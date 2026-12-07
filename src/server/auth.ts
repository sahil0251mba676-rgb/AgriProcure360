import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { UserRole, ErpUser } from '../shared/types.ts';
import { getDb, saveDb } from './db.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export interface SessionPayload {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(user: ErpUser): string {
  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  erpUser?: SessionPayload;
}

export function getAuthStatus() {
  const db = getDb();
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const hasAdminInDb = db.users.some((u) => u.role === 'ADMIN' && u.active);
  return {
    needsInitialSetup: !envPasscodeSet && !db.adminClaimed && !hasAdminInDb,
    envPasscodeConfigured: envPasscodeSet,
    userCount: db.users.length,
  };
}

export function setupInitialAdmin(fullName: string, email: string, password: string): { user: ErpUser; token: string } {
  const status = getAuthStatus();
  if (!status.needsInitialSetup) {
    throw new Error('Admin account is already configured. Please sign in.');
  }
  if (!password || password.trim().length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const db = getDb();
  const cleanEmail = email.trim().toLowerCase() || 'admin@agriprocure360.in';
  const cleanName = fullName.trim() || 'ERP Administrator';
  const adminUser = {
    id: 'usr-admin-1',
    username: 'admin',
    fullName: cleanName,
    email: cleanEmail,
    role: 'ADMIN' as UserRole,
    active: true,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(password),
  };
  db.users.push(adminUser);
  db.adminClaimed = true;
  saveDb();

  const { passwordHash: _ignored, ...safeUser } = adminUser;
  return { user: safeUser, token: signSessionToken(safeUser) };
}

export function loginUser(identifier: string, password: string): { user: ErpUser; token: string } {
  const db = getDb();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const cleanId = identifier.trim().toLowerCase();

  // If ADMIN_PASSCODE env var is set, it always overrides/unlocks admin access
  if (envPasscode && (cleanId === 'admin' || cleanId === 'admin@agriprocure360.in')) {
    const passBuf = Buffer.from(password);
    const envBuf = Buffer.from(envPasscode);
    if (passBuf.length === envBuf.length && crypto.timingSafeEqual(passBuf, envBuf)) {
      const existingAdmin = db.users.find((u) => u.role === 'ADMIN');
      const safeAdmin: ErpUser = existingAdmin
        ? {
            id: existingAdmin.id,
            username: existingAdmin.username,
            fullName: existingAdmin.fullName,
            email: existingAdmin.email,
            role: 'ADMIN',
            active: true,
            createdAt: existingAdmin.createdAt,
          }
        : {
            id: 'usr-admin-env',
            username: 'admin',
            fullName: 'ERP Administrator',
            email: 'admin@agriprocure360.in',
            role: 'ADMIN',
            active: true,
            createdAt: new Date().toISOString(),
          };
      return { user: safeAdmin, token: signSessionToken(safeAdmin) };
    }
  }

  const found = db.users.find(
    (u) =>
      u.active &&
      (u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId)
  );
  if (!found || !verifyPassword(password, found.passwordHash)) {
    throw new Error('Invalid username/email or password.');
  }
  const { passwordHash: _ignored, ...safeUser } = found;
  return { user: safeUser, token: signSessionToken(safeUser) };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.erpUser = payload;
  next();
}

export function requireRoles(...allowed: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.erpUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.erpUser.role === 'ADMIN' || allowed.includes(req.erpUser.role)) {
      next();
      return;
    }
    res.status(403).json({
      error: `Access denied for role ${req.erpUser.role}. Required: ${allowed.join(', ')}`,
    });
  };
}

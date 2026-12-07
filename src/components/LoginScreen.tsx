import React, { useState } from 'react';
import { Sprout, Lock, ShieldCheck, ArrowRight } from 'lucide-react';
import type { ErpUser } from '../shared/types.ts';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import { FormField, PrimaryButton, inputClass } from './FioriPrimitives.tsx';

export function LoginScreen({
  needsInitialSetup,
  onAuthenticated,
}: {
  needsInitialSetup: boolean;
  onAuthenticated: (user: ErpUser) => void;
}) {
  const [fullName, setFullName] = useState('Vikram Singhania');
  const [email, setEmail] = useState('admin@agriprocure360.in');
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSetupAdmin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ user: ErpUser; token: string }>('/api/auth/setup-admin', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize admin.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ user: ErpUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7F5] flex items-center justify-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 bg-white border border-[#DDE3DD] rounded-xl overflow-hidden shadow-sm">
        <div className="md:col-span-5 bg-[#156134] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
                <Sprout className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">AgriProcure 360</span>
            </div>
            <h1 className="text-2xl font-semibold leading-snug mt-8 text-balance">
              Integrated Agricultural Enterprise Resource Planning
            </h1>
            <p className="text-sm text-emerald-100/90 mt-3 leading-relaxed">
              Manage farmer procurement, lab quality grading, batch-tracked warehousing, production milling, GST invoicing, and double-entry accounting in one connected ledger.
            </p>
          </div>

          <div className="pt-8 border-t border-white/15 space-y-2 text-xs text-emerald-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Role-based access control & immutable audit trail</span>
            </div>
            <div className="text-emerald-200/80">
              INR Currency · CGST / SGST / IGST · KG / Quintal / MT
            </div>
          </div>
        </div>

        <div className="md:col-span-7 p-8 flex flex-col justify-center">
          {needsInitialSetup ? (
            <form onSubmit={handleSetupAdmin} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Initial Administrator Setup</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Claim the primary ERP Administrator account to unlock AgriProcure 360 and create team operator roles.
                </p>
              </div>

              {error && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
                  {error}
                </div>
              )}

              <FormField label="Administrator Full Name" required>
                <input
                  type="text"
                  className={inputClass}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </FormField>

              <FormField label="Work Email" required>
                <input
                  type="email"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Set Admin Password" required>
                  <input
                    type="password"
                    className={inputClass}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    required
                  />
                </FormField>
                <FormField label="Confirm Password" required>
                  <input
                    type="password"
                    className={inputClass}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                  />
                </FormField>
              </div>

              <div className="pt-2">
                <PrimaryButton type="submit" disabled={loading} className="w-full py-2.5">
                  <span>{loading ? 'Provisioning Admin...' : 'Claim Admin & Launch ERP'}</span>
                  <ArrowRight className="w-4 h-4" />
                </PrimaryButton>
              </div>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Sign In to AgriProcure 360</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Enter your ERP username (e.g. admin) or email and password.
                </p>
              </div>

              {error && (
                <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
                  {error}
                </div>
              )}

              <FormField label="Username or Email" required>
                <input
                  type="text"
                  className={inputClass}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin or user@company.in"
                  required
                />
              </FormField>

              <FormField label="Password" required>
                <div className="relative">
                  <input
                    type="password"
                    className={inputClass}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                  />
                </div>
              </FormField>

              <div className="pt-2">
                <PrimaryButton type="submit" disabled={loading} className="w-full py-2.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                </PrimaryButton>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

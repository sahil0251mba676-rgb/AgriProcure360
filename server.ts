import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';

import type { UserRole } from './src/shared/types.ts';
import { getDb, saveDb, resetToSampleData } from './src/server/db.ts';
import {
  getAuthStatus,
  setupInitialAdmin,
  loginUser,
  requireAuth,
  requireRoles,
  hashPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import * as erp from './src/server/erpService.ts';
import { askAgriBot } from './src/server/agribot.ts';

dotenv.config();

export function createApp() {
  const app = express();

  app.use(express.json({ limit: '2mb' }));

  // ---------- AUTH ROUTES ----------

  app.get('/api/auth/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  app.post('/api/auth/setup-admin', (req, res) => {
    try {
      const { fullName, email, password } = req.body ?? {};
      const result = setupInitialAdmin(String(fullName ?? ''), String(email ?? ''), String(password ?? ''));
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to initialize admin.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { identifier, password } = req.body ?? {};
      const result = loginUser(String(identifier ?? ''), String(password ?? ''));
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Authentication failed.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.erpUser });
  });

  // ---------- USER & ROLE ADMINISTRATION ----------

  app.get('/api/users', requireAuth, requireRoles('ADMIN'), (_req, res) => {
    const db = getDb();
    res.json(db.users.map(({ passwordHash: _ignored, ...u }) => u));
  });

  app.post('/api/users', requireAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    try {
      const db = getDb();
      const { username, fullName, email, role, password } = req.body ?? {};
      if (!username?.trim() || !email?.trim() || !password || String(password).length < 6) {
        res.status(400).json({ error: 'Username, email, and password (min 6 chars) are required.' });
        return;
      }
      const cleanUser = String(username).trim().toLowerCase();
      const cleanEmail = String(email).trim().toLowerCase();
      if (db.users.some((u) => u.username.toLowerCase() === cleanUser || u.email.toLowerCase() === cleanEmail)) {
        res.status(400).json({ error: 'Username or email already exists.' });
        return;
      }
      const user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        username: cleanUser,
        fullName: String(fullName || username).trim(),
        email: cleanEmail,
        role: (role as UserRole) || 'VIEWER',
        active: true,
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(String(password)),
      };
      db.users.push(user);
      erp.addAuditLog(req.erpUser!, 'Administration', 'CREATE_USER', user.username, `Created user ${user.fullName} with role ${user.role}`);
      saveDb();
      const { passwordHash: _ignored, ...safe } = user;
      res.status(201).json(safe);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create user.' });
    }
  });

  app.patch('/api/users/:id/role', requireAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.role = req.body.role as UserRole;
    if (typeof req.body.active === 'boolean') user.active = req.body.active;
    erp.addAuditLog(req.erpUser!, 'Administration', 'UPDATE_USER_ROLE', user.username, `Updated ${user.username} role to ${user.role}`);
    saveDb();
    const { passwordHash: _ignored, ...safe } = user;
    res.json(safe);
  });

  // ---------- ERP BOOTSTRAP & RESET ----------

  app.get('/api/erp/bootstrap', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({
      dashboard: erp.getDashboardSummary(),
      farmers: db.farmers,
      vendors: db.vendors,
      customers: db.customers,
      crops: db.crops,
      materials: db.materials,
      warehouses: db.warehouses,
      purchaseRequisitions: db.purchaseRequisitions,
      rfqs: db.rfqs,
      purchaseOrders: db.purchaseOrders,
      qualityInspections: db.qualityInspections,
      batches: db.batches,
      materialDocuments: db.materialDocuments,
      transporters: db.transporters,
      shipments: db.shipments,
      boms: db.boms,
      productionOrders: db.productionOrders,
      salesQuotations: db.salesQuotations,
      salesOrders: db.salesOrders,
      invoices: db.invoices,
      payments: db.payments,
      glAccounts: db.glAccounts,
      journalEntries: db.journalEntries,
      auditLogs: db.auditLogs,
      users: db.users.map(({ passwordHash: _ignored, ...u }) => u),
    });
  });

  app.post('/api/erp/reset-sample', requireAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    resetToSampleData();
    erp.addAuditLog(req.erpUser!, 'Administration', 'RESET_SAMPLE_DATA', 'SYS-RESET', 'Reset ERP transactional database to baseline Indian agricultural sample data');
    saveDb();
    res.json({ ok: true });
  });

  // ---------- MASTER DATA & FARMERS ----------

  app.post('/api/farmers', requireAuth, requireRoles('PROCUREMENT_OFFICER', 'SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createFarmer(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to register farmer.' });
    }
  });

  app.post('/api/vendors', requireAuth, requireRoles('PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createVendor(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create vendor.' });
    }
  });

  app.post('/api/customers', requireAuth, requireRoles('SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createCustomer(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create customer.' });
    }
  });

  app.post('/api/crops', requireAuth, requireRoles('PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createCrop(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create crop.' });
    }
  });

  app.post('/api/materials', requireAuth, requireRoles('PROCUREMENT_OFFICER', 'WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createMaterial(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create material.' });
    }
  });

  app.post('/api/warehouses', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createWarehouse(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create warehouse.' });
    }
  });

  app.post('/api/warehouses/:id/locations', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.addStorageLocation(req.erpUser!, String(req.params.id), req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add storage location.' });
    }
  });

  // ---------- PROCUREMENT ----------

  app.post('/api/purchase-requisitions', requireAuth, requireRoles('PROCUREMENT_OFFICER', 'WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createPurchaseRequisition(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create PR.' });
    }
  });

  app.post('/api/rfqs', requireAuth, requireRoles('PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createRfq(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create RFQ.' });
    }
  });

  app.post('/api/rfqs/:id/quotations', requireAuth, requireRoles('PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.addRfqQuotation(req.erpUser!, String(req.params.id), req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record quotation.' });
    }
  });

  app.post('/api/rfqs/:id/award', requireAuth, requireRoles('PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(erp.awardRfqToVendor(req.erpUser!, String(req.params.id), req.body.vendorId, req.body.storageLocationId));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to award RFQ.' });
    }
  });

  app.post('/api/purchase-orders', requireAuth, requireRoles('PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createPurchaseOrder(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create Purchase Order.' });
    }
  });

  app.post('/api/purchase-orders/:id/approve', requireAuth, requireRoles('PROCUREMENT_OFFICER', 'FINANCE_CONTROLLER'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(erp.approvePurchaseOrder(req.erpUser!, String(req.params.id)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to approve PO.' });
    }
  });

  // ---------- QUALITY MANAGEMENT ----------

  app.post('/api/quality-inspections', requireAuth, requireRoles('QUALITY_INSPECTOR', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postQualityInspection(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post quality inspection.' });
    }
  });

  // ---------- INVENTORY ----------

  app.post('/api/inventory/goods-receipt', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postGoodsReceipt(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Goods Receipt.' });
    }
  });

  app.post('/api/inventory/goods-issue', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postManualGoodsIssue(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Goods Issue.' });
    }
  });

  app.post('/api/inventory/stock-transfer', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postStockTransfer(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Stock Transfer.' });
    }
  });

  app.post('/api/inventory/material-documents/:id/reverse', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'FINANCE_CONTROLLER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.reverseMaterialDocument(req.erpUser!, String(req.params.id)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to reverse Material Document.' });
    }
  });

  // ---------- LOGISTICS ----------

  app.post('/api/transporters', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createTransporter(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to register transporter.' });
    }
  });

  app.post('/api/transporters/:id/vehicles', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.addVehicleToTransporter(req.erpUser!, String(req.params.id), req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add vehicle.' });
    }
  });

  app.post('/api/shipments', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'SALES_EXECUTIVE', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createShipment(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create shipment.' });
    }
  });

  app.patch('/api/shipments/:id/status', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(erp.updateShipmentStatus(req.erpUser!, String(req.params.id), req.body.status));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update shipment.' });
    }
  });

  // ---------- PRODUCTION ----------

  app.post('/api/production-orders', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createProductionOrder(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create Production Order.' });
    }
  });

  app.post('/api/production-orders/:id/issue-materials', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(erp.issueProductionMaterials(req.erpUser!, String(req.params.id)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to issue raw materials.' });
    }
  });

  app.post('/api/production-orders/:id/complete', requireAuth, requireRoles('WAREHOUSE_MANAGER'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(erp.completeProductionOrder(req.erpUser!, String(req.params.id), req.body?.actualOutputKg));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to complete Production Order.' });
    }
  });

  // ---------- SALES ----------

  app.post('/api/sales-quotations', requireAuth, requireRoles('SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createSalesQuotation(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create quotation.' });
    }
  });

  app.post('/api/sales-orders', requireAuth, requireRoles('SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.createSalesOrder(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create Sales Order.' });
    }
  });

  app.post('/api/sales-orders/:id/deliver', requireAuth, requireRoles('WAREHOUSE_MANAGER', 'SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.json(erp.deliverSalesOrder(req.erpUser!, String(req.params.id)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to deliver Sales Order.' });
    }
  });

  app.post('/api/sales-orders/:id/invoice', requireAuth, requireRoles('SALES_EXECUTIVE', 'FINANCE_CONTROLLER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postSalesInvoice(req.erpUser!, String(req.params.id)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Sales Invoice.' });
    }
  });

  // ---------- FINANCE & ACCOUNTING ----------

  app.post('/api/finance/vendor-invoices', requireAuth, requireRoles('FINANCE_CONTROLLER', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postVendorInvoice(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Vendor Invoice.' });
    }
  });

  app.post('/api/finance/farmer-payments', requireAuth, requireRoles('FINANCE_CONTROLLER', 'PROCUREMENT_OFFICER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postFarmerPayment(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Farmer Payment.' });
    }
  });

  app.post('/api/finance/invoice-payments', requireAuth, requireRoles('FINANCE_CONTROLLER', 'SALES_EXECUTIVE'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postInvoicePayment(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post payment.' });
    }
  });

  app.post('/api/finance/journal-entries', requireAuth, requireRoles('FINANCE_CONTROLLER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.postManualJournalEntry(req.erpUser!, req.body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post Journal Entry.' });
    }
  });

  app.post('/api/finance/journal-entries/:id/reverse', requireAuth, requireRoles('FINANCE_CONTROLLER'), (req: AuthenticatedRequest, res) => {
    try {
      res.status(201).json(erp.reverseJournalEntry(req.erpUser!, String(req.params.id)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to reverse Journal Entry.' });
    }
  });

  // ---------- AGRIBOT AI (SERVER-SIDE GEMINI) ----------

  app.post('/api/agribot/chat', requireAuth, async (req, res) => {
    try {
      const { prompt, history } = req.body ?? {};
      const result = await askAgriBot(String(prompt ?? ''), Array.isArray(history) ? history : []);
      res.json(result);
    } catch (err) {
      console.error('AgriBot error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'AgriBot failed to generate a response.',
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const PORT = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgriProcure 360 server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start AgriProcure 360 server:', err);
    process.exit(1);
  });
}

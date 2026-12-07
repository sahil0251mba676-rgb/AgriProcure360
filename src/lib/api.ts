import type {
  AuditLog,
  BillOfMaterials,
  CropMaster,
  Customer,
  DashboardSummary,
  ErpUser,
  Farmer,
  GlAccount,
  InventoryBatch,
  Invoice,
  JournalEntry,
  MaterialDocument,
  MaterialMaster,
  Payment,
  PlantWarehouse,
  ProductionOrder,
  PurchaseOrder,
  PurchaseRequisition,
  QualityInspection,
  RequestForQuotation,
  SalesOrder,
  SalesQuotation,
  Shipment,
  Transporter,
  UOM,
  Vendor,
} from '../shared/types.ts';

export interface ErpSnapshot {
  dashboard: DashboardSummary;
  farmers: Farmer[];
  vendors: Vendor[];
  customers: Customer[];
  crops: CropMaster[];
  materials: MaterialMaster[];
  warehouses: PlantWarehouse[];
  purchaseRequisitions: PurchaseRequisition[];
  rfqs: RequestForQuotation[];
  purchaseOrders: PurchaseOrder[];
  qualityInspections: QualityInspection[];
  batches: InventoryBatch[];
  materialDocuments: MaterialDocument[];
  transporters: Transporter[];
  shipments: Shipment[];
  boms: BillOfMaterials[];
  productionOrders: ProductionOrder[];
  salesQuotations: SalesQuotation[];
  salesOrders: SalesOrder[];
  invoices: Invoice[];
  payments: Payment[];
  glAccounts: GlAccount[];
  journalEntries: JournalEntry[];
  auditLogs: AuditLog[];
  users: ErpUser[];
}

// Token held strictly in JS memory (never localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatInrExact(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatNumber(n: number, decimals = 0): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n || 0);
}

export function formatWeightSummary(qtyKg: number): string {
  if (qtyKg >= 1000) {
    return `${formatNumber(qtyKg / 1000, 2)} MT (${formatNumber(qtyKg / 100, 1)} Qtl)`;
  }
  if (qtyKg >= 100) {
    return `${formatNumber(qtyKg / 100, 1)} Qtl (${formatNumber(qtyKg, 0)} KG)`;
  }
  return `${formatNumber(qtyKg, 0)} KG`;
}

export function convertFromKg(qtyKg: number, uom: UOM): number {
  if (uom === 'MT') return Number((qtyKg / 1000).toFixed(3));
  if (uom === 'QUINTAL') return Number((qtyKg / 100).toFixed(2));
  return Number(qtyKg.toFixed(2));
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

import crypto from 'node:crypto';
import type {
  AuditLog,
  DashboardSummary,
  Farmer,
  Vendor,
  Customer,
  MaterialMaster,
  CropMaster,
  PlantWarehouse,
  PurchaseRequisition,
  RequestForQuotation,
  PurchaseOrder,
  QualityInspection,
  InventoryBatch,
  MaterialDocument,
  Transporter,
  Shipment,
  ProductionOrder,
  SalesQuotation,
  SalesOrder,
  Invoice,
  Payment,
  JournalEntry,
  JournalLine,
  UOM,
  QualityGrade,
} from '../shared/types.ts';
import type { SessionPayload } from './auth.ts';
import { getDb, saveDb, nextDocNumber, nextCode, toKg } from './db.ts';

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function addAuditLog(
  actor: Pick<SessionPayload, 'userId' | 'fullName' | 'role'>,
  module: string,
  action: string,
  documentNumber: string,
  details: string
): AuditLog {
  const db = getDb();
  const entry: AuditLog = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    userId: actor.userId,
    userName: actor.fullName,
    role: actor.role,
    module,
    action,
    documentNumber,
    details,
  };
  db.auditLogs.unshift(entry);
  return entry;
}

function postAutoJournal(
  actor: Pick<SessionPayload, 'userId' | 'fullName' | 'role'>,
  date: string,
  sourceModule: string,
  referenceDocNumber: string,
  narration: string,
  lines: { accountCode: string; debitInr: number; creditInr: number }[]
): JournalEntry {
  const db = getDb();
  const resolvedLines: JournalLine[] = lines
    .filter((l) => l.debitInr > 0 || l.creditInr > 0)
    .map((l) => {
      const acct = db.glAccounts.find((a) => a.code === l.accountCode);
      if (!acct) throw new Error(`GL Account ${l.accountCode} not found.`);
      return {
        accountCode: acct.code,
        accountName: acct.name,
        debitInr: round2(l.debitInr),
        creditInr: round2(l.creditInr),
      };
    });

  const totalDebit = round2(resolvedLines.reduce((s, l) => s + l.debitInr, 0));
  const totalCredit = round2(resolvedLines.reduce((s, l) => s + l.creditInr, 0));
  if (Math.abs(totalDebit - totalCredit) > 0.05 || totalDebit <= 0) {
    throw new Error(`Unbalanced journal entry (${totalDebit} DR vs ${totalCredit} CR).`);
  }

  const je: JournalEntry = {
    id: `je-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('JE'),
    date,
    sourceModule,
    referenceDocNumber,
    narration,
    lines: resolvedLines,
    totalDebitInr: totalDebit,
    totalCreditInr: totalCredit,
    postedBy: actor.fullName,
    isReversed: false,
  };
  db.journalEntries.unshift(je);
  return je;
}

// ---------- MASTER DATA ----------

export function createFarmer(
  actor: SessionPayload,
  input: Omit<Farmer, 'id' | 'code' | 'createdAt' | 'status'>
): Farmer {
  const db = getDb();
  if (!input.name?.trim() || !input.phone?.trim()) {
    throw new Error('Farmer name and phone are required.');
  }
  const farmer: Farmer = {
    ...input,
    id: `frm-${crypto.randomUUID().slice(0, 8)}`,
    code: nextCode('FRM'),
    status: 'Active',
    createdAt: new Date().toISOString(),
  };
  db.farmers.unshift(farmer);
  addAuditLog(actor, 'Farmer Management', 'REGISTER_FARMER', farmer.code, `Registered farmer ${farmer.name} (${farmer.district}, ${farmer.state})`);
  saveDb();
  return farmer;
}

export function createVendor(
  actor: SessionPayload,
  input: Omit<Vendor, 'id' | 'code' | 'createdAt' | 'status'>
): Vendor {
  const db = getDb();
  if (!input.name?.trim() || !input.gstin?.trim()) {
    throw new Error('Vendor name and GSTIN are required.');
  }
  const vendor: Vendor = {
    ...input,
    id: `vnd-${crypto.randomUUID().slice(0, 8)}`,
    code: nextCode('VND'),
    status: 'Active',
    createdAt: new Date().toISOString(),
  };
  db.vendors.unshift(vendor);
  addAuditLog(actor, 'Master Data', 'CREATE_VENDOR', vendor.code, `Registered vendor ${vendor.name}`);
  saveDb();
  return vendor;
}

export function createCustomer(
  actor: SessionPayload,
  input: Omit<Customer, 'id' | 'code' | 'createdAt' | 'status'>
): Customer {
  const db = getDb();
  if (!input.name?.trim() || !input.gstin?.trim()) {
    throw new Error('Customer name and GSTIN are required.');
  }
  const customer: Customer = {
    ...input,
    id: `cus-${crypto.randomUUID().slice(0, 8)}`,
    code: nextCode('CUS'),
    status: 'Active',
    createdAt: new Date().toISOString(),
  };
  db.customers.unshift(customer);
  addAuditLog(actor, 'Sales', 'CREATE_CUSTOMER', customer.code, `Registered customer ${customer.name} (${customer.state})`);
  saveDb();
  return customer;
}

export function createCrop(actor: SessionPayload, input: Omit<CropMaster, 'id' | 'code'>): CropMaster {
  const db = getDb();
  if (!input.name?.trim()) throw new Error('Crop name is required.');
  const crop: CropMaster = {
    ...input,
    id: `crp-${crypto.randomUUID().slice(0, 8)}`,
    code: nextCode('CRP'),
  };
  db.crops.unshift(crop);
  addAuditLog(actor, 'Master Data', 'CREATE_CROP', crop.code, `Added crop ${crop.name} (${crop.variety})`);
  saveDb();
  return crop;
}

export function createMaterial(actor: SessionPayload, input: Omit<MaterialMaster, 'id' | 'code'>): MaterialMaster {
  const db = getDb();
  if (!input.name?.trim()) throw new Error('Material name is required.');
  const mat: MaterialMaster = {
    ...input,
    id: `mat-${crypto.randomUUID().slice(0, 8)}`,
    code: nextCode('MAT'),
  };
  db.materials.unshift(mat);
  addAuditLog(actor, 'Master Data', 'CREATE_MATERIAL', mat.code, `Created material ${mat.name}`);
  saveDb();
  return mat;
}

export function createWarehouse(
  actor: SessionPayload,
  input: {
    plantName: string;
    warehouseName: string;
    city: string;
    state: string;
    capacityMt: number;
    initialLocationName?: string;
    initialLocationZone?: 'Ambient Silo' | 'Cold Storage' | 'Dry Bagged' | 'Finished Dispatch' | 'Quarantine';
  }
): PlantWarehouse {
  const db = getDb();
  if (!input.warehouseName?.trim() || !input.city?.trim()) {
    throw new Error('Warehouse name and city are required.');
  }
  const code = nextCode('WH');
  const wh: PlantWarehouse = {
    id: `wh-${crypto.randomUUID().slice(0, 8)}`,
    code,
    plantName: input.plantName.trim(),
    warehouseName: input.warehouseName.trim(),
    city: input.city.trim(),
    state: input.state.trim(),
    capacityMt: Number(input.capacityMt) || 1000,
    storageLocations: [
      {
        id: `loc-${crypto.randomUUID().slice(0, 8)}`,
        code: `${code}-LOC-01`,
        name: input.initialLocationName?.trim() || 'Primary Storage Bay',
        zoneType: input.initialLocationZone || 'Ambient Silo',
        capacityMt: Number(input.capacityMt) || 1000,
      },
    ],
  };
  db.warehouses.push(wh);
  addAuditLog(actor, 'Warehouse Management', 'CREATE_WAREHOUSE', wh.code, `Created plant/warehouse ${wh.warehouseName} in ${wh.city}`);
  saveDb();
  return wh;
}

export function addStorageLocation(
  actor: SessionPayload,
  warehouseId: string,
  input: { name: string; zoneType: 'Ambient Silo' | 'Cold Storage' | 'Dry Bagged' | 'Finished Dispatch' | 'Quarantine'; capacityMt: number }
) {
  const db = getDb();
  const wh = db.warehouses.find((w) => w.id === warehouseId);
  if (!wh) throw new Error('Warehouse not found.');
  const loc = {
    id: `loc-${crypto.randomUUID().slice(0, 8)}`,
    code: `${wh.code}-LOC-${String(wh.storageLocations.length + 1).padStart(2, '0')}`,
    name: input.name.trim(),
    zoneType: input.zoneType,
    capacityMt: Number(input.capacityMt) || 500,
  };
  wh.storageLocations.push(loc);
  addAuditLog(actor, 'Warehouse Management', 'ADD_STORAGE_LOCATION', loc.code, `Added ${loc.name} (${loc.zoneType}) to ${wh.warehouseName}`);
  saveDb();
  return wh;
}

// ---------- PROCUREMENT WORKFLOW ----------

export function createPurchaseRequisition(
  actor: SessionPayload,
  input: {
    department: string;
    materialId: string;
    warehouseId: string;
    qty: number;
    uom: UOM;
    requiredByDate: string;
    notes?: string;
  }
): PurchaseRequisition {
  const db = getDb();
  const mat = db.materials.find((m) => m.id === input.materialId);
  const wh = db.warehouses.find((w) => w.id === input.warehouseId);
  if (!mat || !wh) throw new Error('Invalid material or warehouse.');
  if (input.qty <= 0) throw new Error('Quantity must be positive.');

  const qtyKg = toKg(input.qty, input.uom);
  const pr: PurchaseRequisition = {
    id: `pr-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('PR'),
    date: todayIso(),
    requestedBy: actor.fullName,
    department: input.department || 'Procurement',
    materialId: mat.id,
    warehouseId: wh.id,
    qty: input.qty,
    uom: input.uom,
    requiredByDate: input.requiredByDate || addDays(todayIso(), 10),
    estimatedAmountInr: round2(qtyKg * mat.standardPricePerKgInr),
    status: 'Open',
    notes: input.notes,
  };
  db.purchaseRequisitions.unshift(pr);
  addAuditLog(actor, 'Procurement', 'CREATE_PR', pr.docNumber, `Created PR for ${input.qty} ${input.uom} of ${mat.name}`);
  saveDb();
  return pr;
}

export function createRfq(
  actor: SessionPayload,
  input: {
    prId?: string;
    materialId: string;
    warehouseId: string;
    qty: number;
    uom: UOM;
  }
): RequestForQuotation {
  const db = getDb();
  let materialId = input.materialId;
  let warehouseId = input.warehouseId;
  let qty = input.qty;
  let uom = input.uom;

  if (input.prId) {
    const pr = db.purchaseRequisitions.find((p) => p.id === input.prId);
    if (!pr) throw new Error('Purchase Requisition not found.');
    materialId = pr.materialId;
    warehouseId = pr.warehouseId;
    qty = pr.qty;
    uom = pr.uom;
    pr.status = 'RFQ Created';
  }

  const mat = db.materials.find((m) => m.id === materialId);
  if (!mat) throw new Error('Material not found.');

  const rfq: RequestForQuotation = {
    id: `rfq-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('RFQ'),
    prId: input.prId,
    date: todayIso(),
    materialId,
    warehouseId,
    qty,
    uom,
    quotations: [],
    status: 'Open',
  };
  db.rfqs.unshift(rfq);
  addAuditLog(actor, 'Procurement', 'CREATE_RFQ', rfq.docNumber, `Created RFQ for ${qty} ${uom} ${mat.name}`);
  saveDb();
  return rfq;
}

export function addRfqQuotation(
  actor: SessionPayload,
  rfqId: string,
  input: { vendorId: string; unitPricePerKgInr: number; deliveryDays: number; gstPercent: number }
): RequestForQuotation {
  const db = getDb();
  const rfq = db.rfqs.find((r) => r.id === rfqId);
  if (!rfq) throw new Error('RFQ not found.');
  if (rfq.status === 'Awarded') throw new Error('RFQ is already awarded.');
  const vendor = db.vendors.find((v) => v.id === input.vendorId);
  if (!vendor) throw new Error('Vendor not found.');
  if (input.unitPricePerKgInr <= 0) throw new Error('Unit price must be positive.');

  rfq.quotations = rfq.quotations.filter((q) => q.vendorId !== input.vendorId);
  rfq.quotations.push({
    vendorId: input.vendorId,
    unitPricePerKgInr: round2(input.unitPricePerKgInr),
    deliveryDays: Number(input.deliveryDays) || 7,
    gstPercent: Number(input.gstPercent) || 0,
    quotedDate: todayIso(),
    selected: false,
  });
  rfq.status = 'Evaluated';
  addAuditLog(actor, 'Procurement', 'ADD_VENDOR_QUOTE', rfq.docNumber, `Recorded quote from ${vendor.name} at ₹${input.unitPricePerKgInr}/kg`);
  saveDb();
  return rfq;
}

export function awardRfqToVendor(
  actor: SessionPayload,
  rfqId: string,
  vendorId: string,
  storageLocationId?: string
): { rfq: RequestForQuotation; po: PurchaseOrder } {
  const db = getDb();
  const rfq = db.rfqs.find((r) => r.id === rfqId);
  if (!rfq) throw new Error('RFQ not found.');
  if (rfq.status === 'Awarded') throw new Error('RFQ has already been awarded.');

  const quote = rfq.quotations.find((q) => q.vendorId === vendorId);
  if (!quote) throw new Error('Quotation from selected vendor not found.');
  const wh = db.warehouses.find((w) => w.id === rfq.warehouseId);
  if (!wh) throw new Error('Warehouse not found.');
  const locId = storageLocationId || wh.storageLocations[0]?.id;
  if (!locId) throw new Error('No storage location found in target warehouse.');

  rfq.quotations.forEach((q) => {
    q.selected = q.vendorId === vendorId;
  });
  rfq.status = 'Awarded';

  if (rfq.prId) {
    const pr = db.purchaseRequisitions.find((p) => p.id === rfq.prId);
    if (pr) pr.status = 'PO Created';
  }

  const qtyKg = toKg(rfq.qty, rfq.uom);
  const subtotal = round2(qtyKg * quote.unitPricePerKgInr);
  const gstAmt = round2((subtotal * quote.gstPercent) / 100);
  const po: PurchaseOrder = {
    id: `po-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('PO'),
    poType: 'VENDOR_PO',
    date: todayIso(),
    prId: rfq.prId,
    rfqId: rfq.id,
    vendorId,
    materialId: rfq.materialId,
    warehouseId: rfq.warehouseId,
    storageLocationId: locId,
    qty: rfq.qty,
    uom: rfq.uom,
    qtyKg,
    unitPricePerKgInr: quote.unitPricePerKgInr,
    gstPercent: quote.gstPercent,
    subtotalInr: subtotal,
    gstAmountInr: gstAmt,
    totalAmountInr: round2(subtotal + gstAmt),
    expectedDate: addDays(todayIso(), quote.deliveryDays),
    status: 'Pending Approval',
  };
  db.purchaseOrders.unshift(po);
  addAuditLog(actor, 'Procurement', 'AWARD_RFQ_TO_PO', po.docNumber, `Awarded ${rfq.docNumber} and generated PO ${po.docNumber}`);
  saveDb();
  return { rfq, po };
}

export function createPurchaseOrder(
  actor: SessionPayload,
  input: {
    poType: 'VENDOR_PO' | 'CROP_PROCUREMENT';
    farmerId?: string;
    vendorId?: string;
    materialId: string;
    warehouseId: string;
    storageLocationId: string;
    qty: number;
    uom: UOM;
    unitPricePerKgInr: number;
    gstPercent?: number;
    expectedDate?: string;
    notes?: string;
  }
): PurchaseOrder {
  const db = getDb();
  const mat = db.materials.find((m) => m.id === input.materialId);
  const wh = db.warehouses.find((w) => w.id === input.warehouseId);
  if (!mat || !wh) throw new Error('Material or warehouse not found.');
  if (input.qty <= 0 || input.unitPricePerKgInr <= 0) {
    throw new Error('Quantity and unit price must be greater than zero.');
  }
  if (input.poType === 'CROP_PROCUREMENT' && !db.farmers.some((f) => f.id === input.farmerId)) {
    throw new Error('Valid farmer is required for Crop Procurement Order.');
  }
  if (input.poType === 'VENDOR_PO' && !db.vendors.some((v) => v.id === input.vendorId)) {
    throw new Error('Valid vendor is required for Vendor PO.');
  }

  const qtyKg = toKg(input.qty, input.uom);
  const gstPct = input.gstPercent ?? mat.gstRatePercent;
  const subtotal = round2(qtyKg * input.unitPricePerKgInr);
  const gstAmt = round2((subtotal * gstPct) / 100);
  const docNumber = nextDocNumber(input.poType === 'CROP_PROCUREMENT' ? 'CPO' : 'PO');

  const po: PurchaseOrder = {
    id: `po-${crypto.randomUUID().slice(0, 8)}`,
    docNumber,
    poType: input.poType,
    date: todayIso(),
    farmerId: input.farmerId,
    vendorId: input.vendorId,
    materialId: mat.id,
    warehouseId: wh.id,
    storageLocationId: input.storageLocationId || wh.storageLocations[0].id,
    qty: input.qty,
    uom: input.uom,
    qtyKg,
    unitPricePerKgInr: round2(input.unitPricePerKgInr),
    gstPercent: gstPct,
    subtotalInr: subtotal,
    gstAmountInr: gstAmt,
    totalAmountInr: round2(subtotal + gstAmt),
    expectedDate: input.expectedDate || addDays(todayIso(), 5),
    status: 'Pending Approval',
    notes: input.notes,
  };
  db.purchaseOrders.unshift(po);
  addAuditLog(actor, 'Procurement', 'CREATE_PO', po.docNumber, `Created ${po.poType} for ${po.qty} ${po.uom} ${mat.name} (₹${po.totalAmountInr})`);
  saveDb();
  return po;
}

export function approvePurchaseOrder(actor: SessionPayload, poId: string): PurchaseOrder {
  const db = getDb();
  const po = db.purchaseOrders.find((p) => p.id === poId);
  if (!po) throw new Error('Purchase Order not found.');
  if (po.status !== 'Pending Approval') {
    throw new Error(`Order ${po.docNumber} is already in status ${po.status}.`);
  }
  po.status = 'Approved';
  po.approvedBy = actor.fullName;
  po.approvedAt = new Date().toISOString();
  addAuditLog(actor, 'Procurement', 'APPROVE_PO', po.docNumber, `Approved ${po.docNumber} worth ₹${po.totalAmountInr}`);
  saveDb();
  return po;
}

// ---------- QUALITY MANAGEMENT ----------

export function postQualityInspection(
  actor: SessionPayload,
  input: {
    poId: string;
    moisturePercent: number;
    damagedGrainsPercent: number;
    impuritiesPercent: number;
    assignedGrade: QualityGrade;
    adjustedPricePerKgInr: number;
    decision: 'Accepted' | 'Rejected';
    remarks: string;
  }
): QualityInspection {
  const db = getDb();
  const po = db.purchaseOrders.find((p) => p.id === input.poId);
  if (!po) throw new Error('Purchase Order not found.');
  if (po.status !== 'Approved') {
    throw new Error(`Order ${po.docNumber} must be Approved before Quality Inspection (current: ${po.status}).`);
  }
  if (input.moisturePercent < 0 || input.moisturePercent > 100) {
    throw new Error('Moisture percentage must be between 0 and 100.');
  }

  const qi: QualityInspection = {
    id: `qi-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('QI'),
    date: todayIso(),
    poId: po.id,
    poDocNumber: po.docNumber,
    sourceType: po.poType === 'CROP_PROCUREMENT' ? 'FARMER' : 'VENDOR',
    farmerId: po.farmerId,
    vendorId: po.vendorId,
    materialId: po.materialId,
    inspectorName: actor.fullName,
    moisturePercent: round2(input.moisturePercent),
    damagedGrainsPercent: round2(input.damagedGrainsPercent),
    impuritiesPercent: round2(input.impuritiesPercent),
    assignedGrade: input.assignedGrade,
    adjustedPricePerKgInr: round2(input.adjustedPricePerKgInr || po.unitPricePerKgInr),
    decision: input.decision,
    remarks: input.remarks || '',
  };

  if (input.decision === 'Accepted') {
    po.status = 'QC Passed';
    po.unitPricePerKgInr = qi.adjustedPricePerKgInr;
    po.subtotalInr = round2(po.qtyKg * po.unitPricePerKgInr);
    po.gstAmountInr = round2((po.subtotalInr * po.gstPercent) / 100);
    po.totalAmountInr = round2(po.subtotalInr + po.gstAmountInr);
  } else {
    po.status = 'QC Rejected';
  }

  db.qualityInspections.unshift(qi);
  addAuditLog(
    actor,
    'Quality Management',
    'POST_QUALITY_INSPECTION',
    qi.docNumber,
    `Inspected ${po.docNumber}: Grade ${qi.assignedGrade}, Moisture ${qi.moisturePercent}%, Decision: ${qi.decision}`
  );
  saveDb();
  return qi;
}

// ---------- INVENTORY & WAREHOUSE ----------

export function postGoodsReceipt(
  actor: SessionPayload,
  input: { poId: string; storageLocationId?: string; notes?: string }
): { batch: InventoryBatch; materialDoc: MaterialDocument; journalEntry: JournalEntry } {
  const db = getDb();
  const po = db.purchaseOrders.find((p) => p.id === input.poId);
  if (!po) throw new Error('Purchase Order not found.');
  if (po.poType === 'CROP_PROCUREMENT' && po.status !== 'QC Passed') {
    throw new Error(`Farmer procurement ${po.docNumber} requires Quality Inspection (QC Passed) before Goods Receipt.`);
  }
  if (po.poType === 'VENDOR_PO' && po.status !== 'Approved' && po.status !== 'QC Passed') {
    throw new Error(`Vendor PO ${po.docNumber} must be Approved or QC Passed before Goods Receipt.`);
  }

  const mat = db.materials.find((m) => m.id === po.materialId);
  if (!mat) throw new Error('Material not found.');

  const qi = db.qualityInspections.find((q) => q.poId === po.id && q.decision === 'Accepted');
  const locId = input.storageLocationId || po.storageLocationId;
  const grDocNumber = nextDocNumber('GR');
  const batchNumber = nextDocNumber('BATCH');
  const receivedDate = todayIso();

  const batch: InventoryBatch = {
    id: `bat-${crypto.randomUUID().slice(0, 8)}`,
    batchNumber,
    materialId: po.materialId,
    warehouseId: po.warehouseId,
    storageLocationId: locId,
    qtyKg: po.qtyKg,
    unitCostPerKgInr: po.unitPricePerKgInr,
    grade: qi?.assignedGrade ?? 'A',
    receivedDate,
    expiryDate: addDays(receivedDate, mat.shelfLifeDays),
    sourceDocNumber: grDocNumber,
    status: 'Available',
  };
  db.batches.unshift(batch);

  const mdoc: MaterialDocument = {
    id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: grDocNumber,
    movementType: 'GR',
    date: receivedDate,
    materialId: po.materialId,
    batchId: batch.id,
    batchNumber,
    toWarehouseId: po.warehouseId,
    toLocationId: locId,
    qtyKg: po.qtyKg,
    unitCostPerKgInr: po.unitPricePerKgInr,
    totalValueInr: po.subtotalInr,
    referenceDocNumber: po.docNumber,
    postedBy: actor.fullName,
    isReversed: false,
    notes: input.notes,
  };
  db.materialDocuments.unshift(mdoc);

  po.status = 'Received';
  if (qi) qi.grId = mdoc.id;

  const creditAcct = po.poType === 'CROP_PROCUREMENT' ? '2100' : '2000';
  const je = postAutoJournal(
    actor,
    receivedDate,
    'Inventory',
    grDocNumber,
    `Goods Receipt ${grDocNumber} for ${po.docNumber} (${mat.name})`,
    [
      { accountCode: mat.type === 'FINISHED_GOOD' ? '1210' : '1200', debitInr: po.subtotalInr, creditInr: 0 },
      { accountCode: creditAcct, debitInr: 0, creditInr: po.subtotalInr },
    ]
  );

  addAuditLog(actor, 'Inventory', 'POST_GOODS_RECEIPT', grDocNumber, `Received ${po.qtyKg} KG ${mat.name} into Batch ${batchNumber} (JE: ${je.docNumber})`);
  saveDb();
  return { batch, materialDoc: mdoc, journalEntry: je };
}

function consumeStockFifo(
  materialId: string,
  warehouseId: string,
  requiredKg: number
): { deductions: { batch: InventoryBatch; qtyKg: number; valueInr: number }[]; totalCostInr: number } {
  const db = getDb();
  const candidates = db.batches
    .filter((b) => b.materialId === materialId && b.warehouseId === warehouseId && b.status === 'Available' && b.qtyKg > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

  const totalAvail = candidates.reduce((s, b) => s + b.qtyKg, 0);
  if (totalAvail + 0.001 < requiredKg) {
    const mat = db.materials.find((m) => m.id === materialId);
    const wh = db.warehouses.find((w) => w.id === warehouseId);
    throw new Error(
      `Insufficient stock for ${mat?.name ?? materialId} at ${wh?.warehouseName ?? warehouseId}. Required: ${requiredKg} KG, Available: ${round2(totalAvail)} KG.`
    );
  }

  let remaining = requiredKg;
  const deductions: { batch: InventoryBatch; qtyKg: number; valueInr: number }[] = [];
  let totalCostInr = 0;

  for (const batch of candidates) {
    if (remaining <= 0) break;
    const take = Math.min(batch.qtyKg, remaining);
    batch.qtyKg = round2(batch.qtyKg - take);
    if (batch.qtyKg <= 0.001) {
      batch.qtyKg = 0;
      batch.status = 'Exhausted';
    }
    const val = round2(take * batch.unitCostPerKgInr);
    deductions.push({ batch, qtyKg: take, valueInr: val });
    totalCostInr = round2(totalCostInr + val);
    remaining = round2(remaining - take);
  }

  return { deductions, totalCostInr };
}

export function postManualGoodsIssue(
  actor: SessionPayload,
  input: { batchId: string; qtyKg: number; notes?: string }
): { materialDoc: MaterialDocument; journalEntry: JournalEntry } {
  const db = getDb();
  const batch = db.batches.find((b) => b.id === input.batchId);
  if (!batch) throw new Error('Batch not found.');
  if (input.qtyKg <= 0 || input.qtyKg > batch.qtyKg) {
    throw new Error(`Invalid issue quantity. Available in ${batch.batchNumber}: ${batch.qtyKg} KG.`);
  }
  const mat = db.materials.find((m) => m.id === batch.materialId);
  if (!mat) throw new Error('Material not found.');

  batch.qtyKg = round2(batch.qtyKg - input.qtyKg);
  if (batch.qtyKg <= 0.001) {
    batch.qtyKg = 0;
    batch.status = 'Exhausted';
  }
  const valueInr = round2(input.qtyKg * batch.unitCostPerKgInr);
  const giDocNumber = nextDocNumber('GI');

  const mdoc: MaterialDocument = {
    id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: giDocNumber,
    movementType: 'GI',
    date: todayIso(),
    materialId: batch.materialId,
    batchId: batch.id,
    batchNumber: batch.batchNumber,
    fromWarehouseId: batch.warehouseId,
    fromLocationId: batch.storageLocationId,
    qtyKg: input.qtyKg,
    unitCostPerKgInr: batch.unitCostPerKgInr,
    totalValueInr: valueInr,
    referenceDocNumber: 'MANUAL-GI',
    postedBy: actor.fullName,
    isReversed: false,
    notes: input.notes,
  };
  db.materialDocuments.unshift(mdoc);

  const je = postAutoJournal(
    actor,
    todayIso(),
    'Inventory',
    giDocNumber,
    `Manual Goods Issue ${giDocNumber} (${mat.name})`,
    [
      { accountCode: '5000', debitInr: valueInr, creditInr: 0 },
      { accountCode: mat.type === 'FINISHED_GOOD' ? '1210' : '1200', debitInr: 0, creditInr: valueInr },
    ]
  );

  addAuditLog(actor, 'Inventory', 'POST_GOODS_ISSUE', giDocNumber, `Issued ${input.qtyKg} KG from ${batch.batchNumber}`);
  saveDb();
  return { materialDoc: mdoc, journalEntry: je };
}

export function postStockTransfer(
  actor: SessionPayload,
  input: { batchId: string; toWarehouseId: string; toLocationId: string; qtyKg: number; notes?: string }
): { materialDoc: MaterialDocument; newBatch: InventoryBatch } {
  const db = getDb();
  const srcBatch = db.batches.find((b) => b.id === input.batchId);
  if (!srcBatch) throw new Error('Source batch not found.');
  if (input.qtyKg <= 0 || input.qtyKg > srcBatch.qtyKg) {
    throw new Error(`Invalid transfer quantity. Available in ${srcBatch.batchNumber}: ${srcBatch.qtyKg} KG.`);
  }
  const destWh = db.warehouses.find((w) => w.id === input.toWarehouseId);
  if (!destWh) throw new Error('Destination warehouse not found.');
  const destLoc = destWh.storageLocations.find((l) => l.id === input.toLocationId);
  if (!destLoc) throw new Error('Destination storage location not found.');

  srcBatch.qtyKg = round2(srcBatch.qtyKg - input.qtyKg);
  if (srcBatch.qtyKg <= 0.001) {
    srcBatch.qtyKg = 0;
    srcBatch.status = 'Exhausted';
  }

  const stDocNumber = nextDocNumber('ST');
  const newBatch: InventoryBatch = {
    id: `bat-${crypto.randomUUID().slice(0, 8)}`,
    batchNumber: nextDocNumber('BATCH'),
    materialId: srcBatch.materialId,
    warehouseId: destWh.id,
    storageLocationId: destLoc.id,
    qtyKg: input.qtyKg,
    unitCostPerKgInr: srcBatch.unitCostPerKgInr,
    grade: srcBatch.grade,
    receivedDate: srcBatch.receivedDate,
    expiryDate: srcBatch.expiryDate,
    sourceDocNumber: stDocNumber,
    status: 'Available',
  };
  db.batches.unshift(newBatch);

  const mdoc: MaterialDocument = {
    id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: stDocNumber,
    movementType: 'TRANSFER',
    date: todayIso(),
    materialId: srcBatch.materialId,
    batchId: newBatch.id,
    batchNumber: `${srcBatch.batchNumber} -> ${newBatch.batchNumber}`,
    fromWarehouseId: srcBatch.warehouseId,
    fromLocationId: srcBatch.storageLocationId,
    toWarehouseId: destWh.id,
    toLocationId: destLoc.id,
    qtyKg: input.qtyKg,
    unitCostPerKgInr: srcBatch.unitCostPerKgInr,
    totalValueInr: round2(input.qtyKg * srcBatch.unitCostPerKgInr),
    referenceDocNumber: srcBatch.batchNumber,
    postedBy: actor.fullName,
    isReversed: false,
    notes: input.notes,
  };
  db.materialDocuments.unshift(mdoc);

  addAuditLog(actor, 'Inventory', 'POST_STOCK_TRANSFER', stDocNumber, `Transferred ${input.qtyKg} KG to ${destWh.warehouseName} / ${destLoc.name}`);
  saveDb();
  return { materialDoc: mdoc, newBatch };
}

export function reverseMaterialDocument(actor: SessionPayload, mdocId: string): MaterialDocument {
  const db = getDb();
  const orig = db.materialDocuments.find((m) => m.id === mdocId);
  if (!orig) throw new Error('Material Document not found.');
  if (orig.isReversed || orig.movementType === 'REVERSAL') {
    throw new Error(`Document ${orig.docNumber} is already reversed or is a reversal document.`);
  }

  const batch = db.batches.find((b) => b.id === orig.batchId);
  if (!batch) throw new Error('Associated batch record not found.');

  if (orig.movementType === 'GR' || orig.movementType === 'PRODUCTION_RECEIPT') {
    if (batch.qtyKg + 0.001 < orig.qtyKg) {
      throw new Error(`Cannot reverse ${orig.docNumber}: ${orig.qtyKg} KG received has already been partially consumed (remaining: ${batch.qtyKg} KG).`);
    }
    batch.qtyKg = round2(batch.qtyKg - orig.qtyKg);
    if (batch.qtyKg <= 0.001) {
      batch.qtyKg = 0;
      batch.status = 'Exhausted';
    }
  } else if (orig.movementType === 'GI' || orig.movementType === 'SALES_DELIVERY' || orig.movementType === 'PRODUCTION_CONSUME') {
    batch.qtyKg = round2(batch.qtyKg + orig.qtyKg);
    batch.status = 'Available';
  } else {
    throw new Error(`Reversal of ${orig.movementType} must be handled via reverse transfer.`);
  }

  const revDocNumber = nextDocNumber('REV');
  orig.isReversed = true;
  orig.reversedByDocNumber = revDocNumber;

  const revDoc: MaterialDocument = {
    id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: revDocNumber,
    movementType: 'REVERSAL',
    date: todayIso(),
    materialId: orig.materialId,
    batchId: orig.batchId,
    batchNumber: orig.batchNumber,
    fromWarehouseId: orig.toWarehouseId,
    fromLocationId: orig.toLocationId,
    toWarehouseId: orig.fromWarehouseId,
    toLocationId: orig.fromLocationId,
    qtyKg: orig.qtyKg,
    unitCostPerKgInr: orig.unitCostPerKgInr,
    totalValueInr: orig.totalValueInr,
    referenceDocNumber: orig.docNumber,
    reversesDocNumber: orig.docNumber,
    postedBy: actor.fullName,
    isReversed: false,
    notes: `Reversal of ${orig.docNumber}`,
  };
  db.materialDocuments.unshift(revDoc);

  addAuditLog(actor, 'Inventory', 'REVERSE_MATERIAL_DOC', revDocNumber, `Reversed material document ${orig.docNumber}`);
  saveDb();
  return revDoc;
}

// ---------- LOGISTICS ----------

export function createTransporter(
  actor: SessionPayload,
  input: { name: string; gstin: string; contactPerson: string; phone: string; ratePerKmInr: number }
): Transporter {
  const db = getDb();
  const trn: Transporter = {
    id: `trn-${crypto.randomUUID().slice(0, 8)}`,
    code: nextCode('TRN'),
    name: input.name,
    gstin: input.gstin,
    contactPerson: input.contactPerson,
    phone: input.phone,
    ratePerKmInr: Number(input.ratePerKmInr) || 50,
    vehicles: [],
  };
  db.transporters.unshift(trn);
  addAuditLog(actor, 'Logistics', 'REGISTER_TRANSPORTER', trn.code, `Registered transporter ${trn.name}`);
  saveDb();
  return trn;
}

export function addVehicleToTransporter(
  actor: SessionPayload,
  transporterId: string,
  input: { registrationNumber: string; vehicleType: 'Tractor-Trailer' | '10-Wheeler Truck' | '14-Wheeler Bulk' | 'Reefer Van'; capacityMt: number; driverName: string; driverPhone: string }
): Transporter {
  const db = getDb();
  const trn = db.transporters.find((t) => t.id === transporterId);
  if (!trn) throw new Error('Transporter not found.');
  trn.vehicles.push({
    id: `veh-${crypto.randomUUID().slice(0, 8)}`,
    registrationNumber: input.registrationNumber.toUpperCase(),
    vehicleType: input.vehicleType,
    capacityMt: Number(input.capacityMt) || 15,
    driverName: input.driverName,
    driverPhone: input.driverPhone,
    status: 'Available',
  });
  addAuditLog(actor, 'Logistics', 'ADD_VEHICLE', trn.code, `Added vehicle ${input.registrationNumber} to ${trn.name}`);
  saveDb();
  return trn;
}

export function createShipment(
  actor: SessionPayload,
  input: {
    shipmentType: 'INBOUND_PROCUREMENT' | 'OUTBOUND_SALES' | 'INTER_WAREHOUSE';
    referenceDocNumber: string;
    transporterId: string;
    vehicleId: string;
    origin: string;
    destination: string;
    distanceKm: number;
    weightMt: number;
    loadingChargesInr: number;
    etaDate: string;
  }
): Shipment {
  const db = getDb();
  const trn = db.transporters.find((t) => t.id === input.transporterId);
  if (!trn) throw new Error('Transporter not found.');
  const veh = trn.vehicles.find((v) => v.id === input.vehicleId);
  if (!veh) throw new Error('Vehicle not found.');

  const totalFreight = round2(input.distanceKm * trn.ratePerKmInr + (Number(input.loadingChargesInr) || 0));
  const shipment: Shipment = {
    id: `shp-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('SHP'),
    date: todayIso(),
    shipmentType: input.shipmentType,
    referenceDocNumber: input.referenceDocNumber,
    transporterId: trn.id,
    vehicleId: veh.id,
    origin: input.origin,
    destination: input.destination,
    distanceKm: Number(input.distanceKm),
    weightMt: Number(input.weightMt),
    ratePerKmInr: trn.ratePerKmInr,
    loadingChargesInr: Number(input.loadingChargesInr) || 0,
    totalFreightInr: totalFreight,
    status: 'Planned',
    etaDate: input.etaDate || addDays(todayIso(), 2),
  };
  db.shipments.unshift(shipment);
  addAuditLog(actor, 'Logistics', 'CREATE_SHIPMENT', shipment.docNumber, `Planned shipment ${shipment.docNumber} (${shipment.origin} → ${shipment.destination}, Freight ₹${totalFreight})`);
  saveDb();
  return shipment;
}

export function updateShipmentStatus(
  actor: SessionPayload,
  shipmentId: string,
  status: 'Planned' | 'In Transit' | 'Delivered'
): Shipment {
  const db = getDb();
  const shp = db.shipments.find((s) => s.id === shipmentId);
  if (!shp) throw new Error('Shipment not found.');
  const prevStatus = shp.status;
  shp.status = status;

  const trn = db.transporters.find((t) => t.id === shp.transporterId);
  const veh = trn?.vehicles.find((v) => v.id === shp.vehicleId);
  if (veh) {
    veh.status = status === 'In Transit' ? 'On Trip' : 'Available';
  }

  if (prevStatus !== 'Delivered' && status === 'Delivered') {
    postAutoJournal(
      actor,
      todayIso(),
      'Logistics',
      shp.docNumber,
      `Freight Expense Recognition for Shipment ${shp.docNumber} (${shp.referenceDocNumber})`,
      [
        { accountCode: '5200', debitInr: shp.totalFreightInr, creditInr: 0 },
        { accountCode: '2110', debitInr: 0, creditInr: shp.totalFreightInr },
      ]
    );
  }

  addAuditLog(actor, 'Logistics', 'UPDATE_SHIPMENT_STATUS', shp.docNumber, `Updated shipment ${shp.docNumber} to ${status}`);
  saveDb();
  return shp;
}

// ---------- PRODUCTION MANAGEMENT ----------

export function createProductionOrder(
  actor: SessionPayload,
  input: { bomId: string; warehouseId: string; storageLocationId: string; plannedOutputKg: number }
): ProductionOrder {
  const db = getDb();
  const bom = db.boms.find((b) => b.id === input.bomId);
  if (!bom) throw new Error('BOM not found.');
  if (input.plannedOutputKg <= 0) throw new Error('Planned output quantity must be positive.');

  const prod: ProductionOrder = {
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('PROD'),
    date: todayIso(),
    bomId: bom.id,
    finishedMaterialId: bom.finishedMaterialId,
    warehouseId: input.warehouseId,
    storageLocationId: input.storageLocationId,
    plannedOutputKg: Number(input.plannedOutputKg),
    actualOutputKg: 0,
    status: 'Planned',
    rawMaterialCostInr: 0,
    conversionCostInr: 0,
    totalCostInr: 0,
  };
  db.productionOrders.unshift(prod);
  addAuditLog(actor, 'Production', 'CREATE_PROD_ORDER', prod.docNumber, `Created production order for ${prod.plannedOutputKg} KG`);
  saveDb();
  return prod;
}

export function issueProductionMaterials(actor: SessionPayload, prodId: string): ProductionOrder {
  const db = getDb();
  const prod = db.productionOrders.find((p) => p.id === prodId);
  if (!prod) throw new Error('Production Order not found.');
  if (prod.status !== 'Planned') throw new Error(`Order ${prod.docNumber} already has materials issued.`);
  const bom = db.boms.find((b) => b.id === prod.bomId);
  if (!bom) throw new Error('BOM not found.');

  const scale = prod.plannedOutputKg / bom.outputQtyKg;

  // Validate stock across all BOM components BEFORE mutating!
  for (const comp of bom.components) {
    const reqKg = round2(comp.qtyKg * scale);
    const availKg = db.batches
      .filter((b) => b.materialId === comp.materialId && b.warehouseId === prod.warehouseId && b.status === 'Available')
      .reduce((s, b) => s + b.qtyKg, 0);
    if (availKg + 0.001 < reqKg) {
      const mat = db.materials.find((m) => m.id === comp.materialId);
      throw new Error(`Insufficient stock for BOM component ${mat?.name ?? comp.materialId}: need ${reqKg} KG, available ${round2(availKg)} KG.`);
    }
  }

  let totalRawCost = 0;
  let firstGiDoc = '';

  for (const comp of bom.components) {
    const reqKg = round2(comp.qtyKg * scale);
    const { deductions, totalCostInr } = consumeStockFifo(comp.materialId, prod.warehouseId, reqKg);
    totalRawCost = round2(totalRawCost + totalCostInr);

    for (const d of deductions) {
      const giNum = nextDocNumber('GI');
      if (!firstGiDoc) firstGiDoc = giNum;
      db.materialDocuments.unshift({
        id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
        docNumber: giNum,
        movementType: 'PRODUCTION_CONSUME',
        date: todayIso(),
        materialId: comp.materialId,
        batchId: d.batch.id,
        batchNumber: d.batch.batchNumber,
        fromWarehouseId: prod.warehouseId,
        fromLocationId: d.batch.storageLocationId,
        qtyKg: d.qtyKg,
        unitCostPerKgInr: d.batch.unitCostPerKgInr,
        totalValueInr: d.valueInr,
        referenceDocNumber: prod.docNumber,
        postedBy: actor.fullName,
        isReversed: false,
      });
    }
  }

  prod.rawMaterialCostInr = totalRawCost;
  prod.conversionCostInr = round2(prod.plannedOutputKg * bom.conversionCostPerOutputKgInr);
  prod.totalCostInr = round2(prod.rawMaterialCostInr + prod.conversionCostInr);
  prod.status = 'Materials Issued';
  prod.consumeDocNumber = firstGiDoc;

  postAutoJournal(
    actor,
    todayIso(),
    'Production',
    prod.docNumber,
    `Raw Material Consumption for ${prod.docNumber}`,
    [
      { accountCode: '1250', debitInr: prod.rawMaterialCostInr, creditInr: 0 },
      { accountCode: '1200', debitInr: 0, creditInr: prod.rawMaterialCostInr },
    ]
  );

  addAuditLog(actor, 'Production', 'ISSUE_PROD_MATERIALS', prod.docNumber, `Consumed raw materials worth ₹${prod.rawMaterialCostInr} for ${prod.docNumber}`);
  saveDb();
  return prod;
}

export function completeProductionOrder(
  actor: SessionPayload,
  prodId: string,
  actualOutputKg?: number
): { prod: ProductionOrder; batch: InventoryBatch } {
  const db = getDb();
  const prod = db.productionOrders.find((p) => p.id === prodId);
  if (!prod) throw new Error('Production Order not found.');
  if (prod.status !== 'Materials Issued') {
    throw new Error(`Order ${prod.docNumber} must have Materials Issued before completion.`);
  }
  const mat = db.materials.find((m) => m.id === prod.finishedMaterialId);
  if (!mat) throw new Error('Finished material not found.');

  const outKg = Number(actualOutputKg) > 0 ? Number(actualOutputKg) : prod.plannedOutputKg;
  const unitCost = round2(prod.totalCostInr / outKg);
  const grNum = nextDocNumber('GR');
  const batchNum = nextDocNumber('BATCH');
  const today = todayIso();

  const batch: InventoryBatch = {
    id: `bat-${crypto.randomUUID().slice(0, 8)}`,
    batchNumber: batchNum,
    materialId: mat.id,
    warehouseId: prod.warehouseId,
    storageLocationId: prod.storageLocationId,
    qtyKg: outKg,
    unitCostPerKgInr: unitCost,
    grade: 'A',
    receivedDate: today,
    expiryDate: addDays(today, mat.shelfLifeDays),
    sourceDocNumber: prod.docNumber,
    status: 'Available',
  };
  db.batches.unshift(batch);

  db.materialDocuments.unshift({
    id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: grNum,
    movementType: 'PRODUCTION_RECEIPT',
    date: today,
    materialId: mat.id,
    batchId: batch.id,
    batchNumber: batchNum,
    toWarehouseId: prod.warehouseId,
    toLocationId: prod.storageLocationId,
    qtyKg: outKg,
    unitCostPerKgInr: unitCost,
    totalValueInr: prod.totalCostInr,
    referenceDocNumber: prod.docNumber,
    postedBy: actor.fullName,
    isReversed: false,
  });

  prod.actualOutputKg = outKg;
  prod.status = 'Completed';
  prod.receiptDocNumber = grNum;
  prod.batchNumber = batchNum;

  postAutoJournal(
    actor,
    today,
    'Production',
    prod.docNumber,
    `Finished Goods Receipt ${grNum} for ${prod.docNumber}`,
    [
      { accountCode: '1210', debitInr: prod.totalCostInr, creditInr: 0 },
      { accountCode: '1250', debitInr: 0, creditInr: prod.rawMaterialCostInr },
      { accountCode: '5100', debitInr: 0, creditInr: prod.conversionCostInr },
    ]
  );

  addAuditLog(actor, 'Production', 'COMPLETE_PROD_ORDER', prod.docNumber, `Produced ${outKg} KG of ${mat.name} into Batch ${batchNum}`);
  saveDb();
  return { prod, batch };
}

// ---------- SALES MANAGEMENT ----------

export function createSalesQuotation(
  actor: SessionPayload,
  input: { customerId: string; materialId: string; warehouseId: string; qty: number; uom: UOM; unitPricePerKgInr: number }
): SalesQuotation {
  const db = getDb();
  const cus = db.customers.find((c) => c.id === input.customerId);
  const mat = db.materials.find((m) => m.id === input.materialId);
  if (!cus || !mat) throw new Error('Invalid customer or material.');
  const qtyKg = toKg(input.qty, input.uom);
  const subtotal = round2(qtyKg * input.unitPricePerKgInr);
  const gst = round2((subtotal * mat.gstRatePercent) / 100);
  const sq: SalesQuotation = {
    id: `sq-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('SQ'),
    date: todayIso(),
    customerId: cus.id,
    materialId: mat.id,
    warehouseId: input.warehouseId,
    qty: input.qty,
    uom: input.uom,
    unitPricePerKgInr: round2(input.unitPricePerKgInr),
    gstPercent: mat.gstRatePercent,
    totalAmountInr: round2(subtotal + gst),
    validUntil: addDays(todayIso(), 14),
    status: 'Open',
  };
  db.salesQuotations.unshift(sq);
  addAuditLog(actor, 'Sales', 'CREATE_SALES_QUOTATION', sq.docNumber, `Quoted ${input.qty} ${input.uom} ${mat.name} to ${cus.name}`);
  saveDb();
  return sq;
}

export function createSalesOrder(
  actor: SessionPayload,
  input: {
    quotationId?: string;
    customerId: string;
    materialId: string;
    warehouseId: string;
    storageLocationId?: string;
    qty: number;
    uom: UOM;
    unitPricePerKgInr: number;
    deliveryDate?: string;
  }
): SalesOrder {
  const db = getDb();
  let customerId = input.customerId;
  let materialId = input.materialId;
  let warehouseId = input.warehouseId;
  let qty = input.qty;
  let uom = input.uom;
  let unitPrice = input.unitPricePerKgInr;

  if (input.quotationId) {
    const sq = db.salesQuotations.find((q) => q.id === input.quotationId);
    if (!sq) throw new Error('Sales Quotation not found.');
    if (sq.status === 'Converted') throw new Error('Quotation already converted.');
    sq.status = 'Converted';
    customerId = sq.customerId;
    materialId = sq.materialId;
    warehouseId = sq.warehouseId;
    qty = sq.qty;
    uom = sq.uom;
    unitPrice = sq.unitPricePerKgInr;
  }

  const cus = db.customers.find((c) => c.id === customerId);
  const mat = db.materials.find((m) => m.id === materialId);
  const wh = db.warehouses.find((w) => w.id === warehouseId);
  if (!cus || !mat || !wh) throw new Error('Invalid customer, material, or warehouse.');

  const qtyKg = toKg(qty, uom);
  const subtotal = round2(qtyKg * unitPrice);
  const gstAmt = round2((subtotal * mat.gstRatePercent) / 100);
  const isInterState = cus.state.toLowerCase() !== wh.state.toLowerCase();

  const so: SalesOrder = {
    id: `so-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: nextDocNumber('SO'),
    date: todayIso(),
    quotationId: input.quotationId,
    customerId: cus.id,
    materialId: mat.id,
    warehouseId: wh.id,
    storageLocationId: input.storageLocationId || wh.storageLocations[0].id,
    qty,
    uom,
    qtyKg,
    unitPricePerKgInr: round2(unitPrice),
    gstPercent: mat.gstRatePercent,
    isInterState,
    subtotalInr: subtotal,
    cgstInr: isInterState ? 0 : round2(gstAmt / 2),
    sgstInr: isInterState ? 0 : round2(gstAmt / 2),
    igstInr: isInterState ? gstAmt : 0,
    totalAmountInr: round2(subtotal + gstAmt),
    deliveryDate: input.deliveryDate || addDays(todayIso(), 3),
    status: 'Confirmed',
  };
  db.salesOrders.unshift(so);
  addAuditLog(actor, 'Sales', 'CREATE_SALES_ORDER', so.docNumber, `Confirmed Sales Order ${so.docNumber} for ${cus.name} (₹${so.totalAmountInr})`);
  saveDb();
  return so;
}

export function deliverSalesOrder(actor: SessionPayload, soId: string): { so: SalesOrder; materialDoc: MaterialDocument } {
  const db = getDb();
  const so = db.salesOrders.find((s) => s.id === soId);
  if (!so) throw new Error('Sales Order not found.');
  if (so.status !== 'Confirmed') throw new Error(`Sales Order ${so.docNumber} is already ${so.status}.`);

  const { deductions, totalCostInr } = consumeStockFifo(so.materialId, so.warehouseId, so.qtyKg);
  const giNum = nextDocNumber('GI');
  const firstBatch = deductions[0].batch;

  const mdoc: MaterialDocument = {
    id: `mdoc-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: giNum,
    movementType: 'SALES_DELIVERY',
    date: todayIso(),
    materialId: so.materialId,
    batchId: firstBatch.id,
    batchNumber: deductions.map((d) => d.batch.batchNumber).join(', '),
    fromWarehouseId: so.warehouseId,
    fromLocationId: firstBatch.storageLocationId,
    qtyKg: so.qtyKg,
    unitCostPerKgInr: round2(totalCostInr / so.qtyKg),
    totalValueInr: totalCostInr,
    referenceDocNumber: so.docNumber,
    postedBy: actor.fullName,
    isReversed: false,
  };
  db.materialDocuments.unshift(mdoc);

  so.status = 'Delivered';
  so.deliveryDocNumber = giNum;
  addAuditLog(actor, 'Sales', 'POST_SALES_DELIVERY', giNum, `Delivered ${so.qtyKg} KG for ${so.docNumber} (COGS ₹${totalCostInr})`);
  saveDb();
  return { so, materialDoc: mdoc };
}

export function postSalesInvoice(actor: SessionPayload, soId: string): { invoice: Invoice; journalEntry: JournalEntry } {
  const db = getDb();
  const so = db.salesOrders.find((s) => s.id === soId);
  if (!so) throw new Error('Sales Order not found.');
  if (so.status !== 'Delivered') {
    throw new Error(`Sales Order ${so.docNumber} must be Delivered before invoicing.`);
  }
  const cus = db.customers.find((c) => c.id === so.customerId);
  const mat = db.materials.find((m) => m.id === so.materialId);
  if (!cus || !mat) throw new Error('Customer or material not found.');

  const deliveryDoc = db.materialDocuments.find((m) => m.docNumber === so.deliveryDocNumber);
  const cogsInr = deliveryDoc?.totalValueInr ?? round2(so.qtyKg * mat.standardPricePerKgInr);
  const gstTotal = round2(so.cgstInr + so.sgstInr + so.igstInr);
  const invNum = nextDocNumber('SINV');
  const date = todayIso();

  const jeLines: { accountCode: string; debitInr: number; creditInr: number }[] = [
    { accountCode: '1100', debitInr: so.totalAmountInr, creditInr: 0 },
    { accountCode: '5000', debitInr: cogsInr, creditInr: 0 },
    { accountCode: '4000', debitInr: 0, creditInr: so.subtotalInr },
    { accountCode: mat.type === 'FINISHED_GOOD' ? '1210' : '1200', debitInr: 0, creditInr: cogsInr },
  ];
  if (gstTotal > 0) {
    jeLines.push({ accountCode: '2200', debitInr: 0, creditInr: gstTotal });
  }

  const je = postAutoJournal(
    actor,
    date,
    'Sales',
    invNum,
    `Sales Invoice ${invNum} & COGS for ${so.docNumber} (${cus.name})`,
    jeLines
  );

  const invoice: Invoice = {
    id: `inv-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: invNum,
    invoiceType: 'SALES_INVOICE',
    date,
    dueDate: addDays(date, cus.paymentTermsDays),
    partyId: cus.id,
    partyName: cus.name,
    referenceDocNumber: so.docNumber,
    subtotalInr: so.subtotalInr,
    cgstInr: so.cgstInr,
    sgstInr: so.sgstInr,
    igstInr: so.igstInr,
    gstTotalInr: gstTotal,
    totalAmountInr: so.totalAmountInr,
    paidAmountInr: 0,
    status: 'Posted',
    journalDocNumber: je.docNumber,
    isReversed: false,
  };
  db.invoices.unshift(invoice);
  so.status = 'Invoiced';
  so.invoiceId = invoice.id;

  addAuditLog(actor, 'Sales', 'POST_SALES_INVOICE', invNum, `Posted Sales Invoice ${invNum} for ₹${invoice.totalAmountInr}`);
  saveDb();
  return { invoice, journalEntry: je };
}

// ---------- FINANCE & PAYMENTS ----------

export function postVendorInvoice(
  actor: SessionPayload,
  input: { poId: string; isInterState?: boolean }
): { invoice: Invoice; journalEntry: JournalEntry } {
  const db = getDb();
  const po = db.purchaseOrders.find((p) => p.id === input.poId);
  if (!po || po.poType !== 'VENDOR_PO') throw new Error('Vendor PO not found.');
  if (po.status !== 'Received') {
    throw new Error(`PO ${po.docNumber} must be Received (GR posted) before 3-way invoice verification.`);
  }
  const vendor = db.vendors.find((v) => v.id === po.vendorId);
  const wh = db.warehouses.find((w) => w.id === po.warehouseId);
  if (!vendor || !wh) throw new Error('Vendor or warehouse not found.');

  const isInterState = input.isInterState ?? vendor.state.toLowerCase() !== wh.state.toLowerCase();
  const gstTotal = po.gstAmountInr;
  const invNum = nextDocNumber('VINV');
  const date = todayIso();

  const jeLines: { accountCode: string; debitInr: number; creditInr: number }[] = [
    { accountCode: '2000', debitInr: po.subtotalInr, creditInr: 0 },
    { accountCode: '2110', debitInr: 0, creditInr: po.totalAmountInr },
  ];
  if (gstTotal > 0) {
    jeLines.push({ accountCode: '1300', debitInr: gstTotal, creditInr: 0 });
  }

  const je = postAutoJournal(
    actor,
    date,
    'Finance',
    invNum,
    `3-Way Verified Vendor Invoice ${invNum} for ${po.docNumber} (${vendor.name})`,
    jeLines
  );

  const invoice: Invoice = {
    id: `inv-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: invNum,
    invoiceType: 'VENDOR_INVOICE',
    date,
    dueDate: addDays(date, vendor.paymentTermsDays),
    partyId: vendor.id,
    partyName: vendor.name,
    referenceDocNumber: po.docNumber,
    subtotalInr: po.subtotalInr,
    cgstInr: isInterState ? 0 : round2(gstTotal / 2),
    sgstInr: isInterState ? 0 : round2(gstTotal / 2),
    igstInr: isInterState ? gstTotal : 0,
    gstTotalInr: gstTotal,
    totalAmountInr: po.totalAmountInr,
    paidAmountInr: 0,
    status: 'Posted',
    threeWayMatched: true,
    journalDocNumber: je.docNumber,
    isReversed: false,
  };
  db.invoices.unshift(invoice);
  po.status = 'Invoiced';

  addAuditLog(actor, 'Finance', 'POST_VENDOR_INVOICE', invNum, `Verified and posted Vendor Invoice ${invNum} for ₹${invoice.totalAmountInr}`);
  saveDb();
  return { invoice, journalEntry: je };
}

export function postFarmerPayment(
  actor: SessionPayload,
  input: { poId: string; mode: 'NEFT' | 'RTGS' | 'UPI' | 'IMPS' | 'Cheque'; utrReference?: string }
): { payment: Payment; journalEntry: JournalEntry } {
  const db = getDb();
  const po = db.purchaseOrders.find((p) => p.id === input.poId);
  if (!po || po.poType !== 'CROP_PROCUREMENT') throw new Error('Crop Procurement Order not found.');
  if (po.status !== 'Received') {
    throw new Error(`Order ${po.docNumber} must be Received (GR posted) before farmer payment (current: ${po.status}).`);
  }
  const farmer = db.farmers.find((f) => f.id === po.farmerId);
  if (!farmer) throw new Error('Farmer not found.');

  const payNum = nextDocNumber('FPAY');
  const date = todayIso();
  const je = postAutoJournal(
    actor,
    date,
    'Finance',
    payNum,
    `Farmer Settlement ${payNum} to ${farmer.name} (${po.docNumber})`,
    [
      { accountCode: '2100', debitInr: po.totalAmountInr, creditInr: 0 },
      { accountCode: '1000', debitInr: 0, creditInr: po.totalAmountInr },
    ]
  );

  const payment: Payment = {
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: payNum,
    paymentType: 'FARMER_PAYMENT',
    date,
    partyId: farmer.id,
    partyName: farmer.name,
    referenceDocNumber: po.docNumber,
    amountInr: po.totalAmountInr,
    mode: input.mode,
    utrReference: input.utrReference?.trim() || `${input.mode}-${Date.now().toString().slice(-8)}`,
    journalDocNumber: je.docNumber,
    status: 'Posted',
  };
  db.payments.unshift(payment);
  po.status = 'Paid';

  addAuditLog(actor, 'Finance', 'POST_FARMER_PAYMENT', payNum, `Paid ₹${po.totalAmountInr} to ${farmer.name} via ${input.mode}`);
  saveDb();
  return { payment, journalEntry: je };
}

export function postInvoicePayment(
  actor: SessionPayload,
  input: {
    invoiceId: string;
    amountInr: number;
    mode: 'NEFT' | 'RTGS' | 'UPI' | 'IMPS' | 'Cheque';
    utrReference?: string;
  }
): { payment: Payment; journalEntry: JournalEntry; invoice: Invoice } {
  const db = getDb();
  const inv = db.invoices.find((i) => i.id === input.invoiceId);
  if (!inv) throw new Error('Invoice not found.');
  if (inv.isReversed || inv.status === 'Paid') {
    throw new Error(`Invoice ${inv.docNumber} cannot accept payments (status: ${inv.status}).`);
  }
  const balance = round2(inv.totalAmountInr - inv.paidAmountInr);
  const amt = round2(Number(input.amountInr));
  if (amt <= 0 || amt > balance + 0.01) {
    throw new Error(`Payment amount ₹${amt} exceeds remaining invoice balance ₹${balance}.`);
  }

  const isVendor = inv.invoiceType === 'VENDOR_INVOICE';
  const payNum = nextDocNumber(isVendor ? 'VPAY' : 'CPAY');
  const date = todayIso();

  const je = postAutoJournal(
    actor,
    date,
    'Finance',
    payNum,
    isVendor
      ? `Vendor Payment ${payNum} for ${inv.docNumber} (${inv.partyName})`
      : `Customer Receipt ${payNum} for ${inv.docNumber} (${inv.partyName})`,
    isVendor
      ? [
          { accountCode: '2110', debitInr: amt, creditInr: 0 },
          { accountCode: '1000', debitInr: 0, creditInr: amt },
        ]
      : [
          { accountCode: '1000', debitInr: amt, creditInr: 0 },
          { accountCode: '1100', debitInr: 0, creditInr: amt },
        ]
  );

  inv.paidAmountInr = round2(inv.paidAmountInr + amt);
  inv.status = inv.paidAmountInr >= inv.totalAmountInr - 0.01 ? 'Paid' : 'Partially Paid';

  if (!isVendor && inv.status === 'Paid') {
    const so = db.salesOrders.find((s) => s.docNumber === inv.referenceDocNumber);
    if (so) so.status = 'Paid';
  }
  if (isVendor && inv.status === 'Paid') {
    const po = db.purchaseOrders.find((p) => p.docNumber === inv.referenceDocNumber);
    if (po) po.status = 'Paid';
  }

  const payment: Payment = {
    id: `pay-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: payNum,
    paymentType: isVendor ? 'VENDOR_PAYMENT' : 'CUSTOMER_RECEIPT',
    date,
    partyId: inv.partyId,
    partyName: inv.partyName,
    referenceDocNumber: inv.docNumber,
    amountInr: amt,
    mode: input.mode,
    utrReference: input.utrReference?.trim() || `${input.mode}-${Date.now().toString().slice(-8)}`,
    journalDocNumber: je.docNumber,
    status: 'Posted',
  };
  db.payments.unshift(payment);

  addAuditLog(actor, 'Finance', isVendor ? 'POST_VENDOR_PAYMENT' : 'POST_CUSTOMER_RECEIPT', payNum, `${isVendor ? 'Paid' : 'Collected'} ₹${amt} against ${inv.docNumber}`);
  saveDb();
  return { payment, journalEntry: je, invoice: inv };
}

export function postManualJournalEntry(
  actor: SessionPayload,
  input: { date?: string; narration: string; lines: { accountCode: string; debitInr: number; creditInr: number }[] }
): JournalEntry {
  if (!input.narration?.trim()) throw new Error('Narration is required.');
  if (!Array.isArray(input.lines) || input.lines.length < 2) {
    throw new Error('At least two journal lines are required.');
  }
  const je = postAutoJournal(
    actor,
    input.date || todayIso(),
    'Finance',
    'MANUAL-JE',
    input.narration.trim(),
    input.lines
  );
  addAuditLog(actor, 'Finance', 'POST_JOURNAL_ENTRY', je.docNumber, `Posted manual journal ${je.docNumber} (₹${je.totalDebitInr})`);
  saveDb();
  return je;
}

export function reverseJournalEntry(actor: SessionPayload, jeId: string): JournalEntry {
  const db = getDb();
  const orig = db.journalEntries.find((j) => j.id === jeId);
  if (!orig) throw new Error('Journal Entry not found.');
  if (orig.isReversed || orig.reversesDocNumber) {
    throw new Error(`Journal Entry ${orig.docNumber} is already reversed or is itself a reversal.`);
  }

  const revDocNumber = nextDocNumber('REV');
  const reversedLines: JournalLine[] = orig.lines.map((l) => ({
    accountCode: l.accountCode,
    accountName: l.accountName,
    debitInr: l.creditInr,
    creditInr: l.debitInr,
  }));

  const revEntry: JournalEntry = {
    id: `je-${crypto.randomUUID().slice(0, 8)}`,
    docNumber: revDocNumber,
    date: todayIso(),
    sourceModule: 'Finance',
    referenceDocNumber: orig.docNumber,
    reversesDocNumber: orig.docNumber,
    narration: `Reversal of ${orig.docNumber}: ${orig.narration}`,
    lines: reversedLines,
    totalDebitInr: orig.totalCreditInr,
    totalCreditInr: orig.totalDebitInr,
    postedBy: actor.fullName,
    isReversed: false,
  };

  orig.isReversed = true;
  orig.reversedByDocNumber = revDocNumber;
  db.journalEntries.unshift(revEntry);

  addAuditLog(actor, 'Finance', 'REVERSE_JOURNAL_ENTRY', revDocNumber, `Posted reversal ${revDocNumber} for ${orig.docNumber}`);
  saveDb();
  return revEntry;
}

// ---------- DASHBOARD & ANALYTICS ----------

export function getDashboardSummary(): DashboardSummary {
  const db = getDb();

  const totalProcurementInr = round2(
    db.purchaseOrders
      .filter((p) => p.status !== 'QC Rejected')
      .reduce((s, p) => s + p.totalAmountInr, 0)
  );
  const registeredFarmers = db.farmers.filter((f) => f.status === 'Active').length;
  const activeBatches = db.batches.filter((b) => b.status === 'Available' && b.qtyKg > 0);
  const totalInventoryKg = round2(activeBatches.reduce((s, b) => s + b.qtyKg, 0));
  const totalInventoryValueInr = round2(activeBatches.reduce((s, b) => s + b.qtyKg * b.unitCostPerKgInr, 0));

  const pendingPurchaseOrders = db.purchaseOrders.filter(
    (p) => p.status === 'Pending Approval' || p.status === 'Approved' || p.status === 'QC Passed'
  ).length;

  const pendingInvoices = db.invoices.filter(
    (i) => !i.isReversed && (i.status === 'Posted' || i.status === 'Partially Paid')
  ).length;

  const totalSalesInr = round2(
    db.invoices
      .filter((i) => i.invoiceType === 'SALES_INVOICE' && !i.isReversed)
      .reduce((s, i) => s + i.totalAmountInr, 0)
  );

  const vendorPayablesInr = round2(
    db.invoices
      .filter((i) => i.invoiceType === 'VENDOR_INVOICE' && !i.isReversed)
      .reduce((s, i) => s + (i.totalAmountInr - i.paidAmountInr), 0)
  );

  const farmerPayablesInr = round2(
    db.purchaseOrders
      .filter((p) => p.poType === 'CROP_PROCUREMENT' && p.status === 'Received')
      .reduce((s, p) => s + p.totalAmountInr, 0)
  );

  const outstandingPayablesInr = round2(vendorPayablesInr + farmerPayablesInr);
  const outstandingReceivablesInr = round2(
    db.invoices
      .filter((i) => i.invoiceType === 'SALES_INVOICE' && !i.isReversed)
      .reduce((s, i) => s + (i.totalAmountInr - i.paidAmountInr), 0)
  );

  let lowStockCount = 0;
  for (const mat of db.materials) {
    const qty = activeBatches
      .filter((b) => b.materialId === mat.id)
      .reduce((s, b) => s + b.qtyKg, 0);
    if (qty < mat.minStockKg) lowStockCount++;
  }

  const thirtyDaysAhead = addDays(todayIso(), 30);
  const expiringSoonCount = activeBatches.filter((b) => b.expiryDate <= thirtyDaysAhead).length;

  const monthMap = new Map<string, { procurementInr: number; salesInr: number }>();
  for (const po of db.purchaseOrders) {
    if (po.status === 'QC Rejected') continue;
    const m = po.date.slice(0, 7);
    const cur = monthMap.get(m) ?? { procurementInr: 0, salesInr: 0 };
    cur.procurementInr = round2(cur.procurementInr + po.totalAmountInr);
    monthMap.set(m, cur);
  }
  for (const inv of db.invoices) {
    if (inv.invoiceType !== 'SALES_INVOICE' || inv.isReversed) continue;
    const m = inv.date.slice(0, 7);
    const cur = monthMap.get(m) ?? { procurementInr: 0, salesInr: 0 };
    cur.salesInr = round2(cur.salesInr + inv.totalAmountInr);
    monthMap.set(m, cur);
  }

  const monthlySeries = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({
      month,
      procurementInr: v.procurementInr,
      salesInr: v.salesInr,
    }));

  const cropMap = new Map<string, { qtyKg: number; valueInr: number }>();
  for (const po of db.purchaseOrders) {
    if (po.poType !== 'CROP_PROCUREMENT' || po.status === 'QC Rejected') continue;
    const mat = db.materials.find((m) => m.id === po.materialId);
    const crop = db.crops.find((c) => c.id === mat?.cropId);
    const name = crop?.name ?? mat?.name ?? 'Other Crop';
    const cur = cropMap.get(name) ?? { qtyKg: 0, valueInr: 0 };
    cur.qtyKg = round2(cur.qtyKg + po.qtyKg);
    cur.valueInr = round2(cur.valueInr + po.totalAmountInr);
    cropMap.set(name, cur);
  }
  const cropProcurementBreakdown = Array.from(cropMap.entries()).map(([cropName, v]) => ({
    cropName,
    qtyKg: v.qtyKg,
    valueInr: v.valueInr,
  }));

  return {
    totalProcurementInr,
    registeredFarmers,
    totalInventoryKg,
    totalInventoryValueInr,
    pendingPurchaseOrders,
    pendingInvoices,
    totalSalesInr,
    outstandingPayablesInr,
    outstandingReceivablesInr,
    farmerPayablesInr,
    lowStockCount,
    expiringSoonCount,
    monthlySeries,
    cropProcurementBreakdown,
  };
}

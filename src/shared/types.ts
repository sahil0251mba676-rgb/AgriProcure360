export type UserRole =
  | 'ADMIN'
  | 'PROCUREMENT_OFFICER'
  | 'QUALITY_INSPECTOR'
  | 'WAREHOUSE_MANAGER'
  | 'FINANCE_CONTROLLER'
  | 'SALES_EXECUTIVE'
  | 'VIEWER';

export type UOM = 'KG' | 'QUINTAL' | 'MT';

export type QualityGrade = 'A' | 'B' | 'C';

export interface ErpUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface Farmer {
  id: string;
  code: string;
  name: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  landAcres: number;
  primaryCrops: string[];
  kisanId: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface Vendor {
  id: string;
  code: string;
  name: string;
  category: 'Agri Inputs' | 'Packaging' | 'Logistics' | 'Commodity Trader' | 'Machinery';
  gstin: string;
  state: string;
  contactPerson: string;
  phone: string;
  email: string;
  paymentTermsDays: number;
  bankDetails: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  segment: 'Flour & Rice Mill' | 'Retail Chain' | 'Food Processor' | 'Exporter' | 'Wholesaler';
  gstin: string;
  state: string;
  contactPerson: string;
  phone: string;
  email: string;
  creditLimitInr: number;
  paymentTermsDays: number;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface CropMaster {
  id: string;
  code: string;
  name: string;
  variety: string;
  season: 'Kharif' | 'Rabi' | 'Zaid' | 'Perennial';
  hsnCode: string;
  gstRatePercent: number;
  baseUom: UOM;
  mspPerQuintalInr: number;
  gradeARatePerQuintalInr: number;
  gradeBRatePerQuintalInr: number;
  gradeCRatePerQuintalInr: number;
  shelfLifeDays: number;
}

export interface MaterialMaster {
  id: string;
  code: string;
  name: string;
  type: 'RAW_CROP' | 'PACKAGING' | 'FINISHED_GOOD';
  cropId?: string;
  hsnCode: string;
  gstRatePercent: number;
  baseUom: UOM;
  standardPricePerKgInr: number;
  minStockKg: number;
  shelfLifeDays: number;
}

export interface PlantWarehouse {
  id: string;
  code: string;
  plantName: string;
  warehouseName: string;
  city: string;
  state: string;
  capacityMt: number;
  storageLocations: StorageLocation[];
}

export interface StorageLocation {
  id: string;
  code: string;
  name: string;
  zoneType: 'Ambient Silo' | 'Cold Storage' | 'Dry Bagged' | 'Finished Dispatch' | 'Quarantine';
  capacityMt: number;
}

export interface PurchaseRequisition {
  id: string;
  docNumber: string;
  date: string;
  requestedBy: string;
  department: string;
  materialId: string;
  warehouseId: string;
  qty: number;
  uom: UOM;
  requiredByDate: string;
  estimatedAmountInr: number;
  status: 'Open' | 'RFQ Created' | 'PO Created' | 'Closed';
  notes?: string;
}

export interface RfqQuotationItem {
  vendorId: string;
  unitPricePerKgInr: number;
  deliveryDays: number;
  gstPercent: number;
  quotedDate: string;
  selected: boolean;
}

export interface RequestForQuotation {
  id: string;
  docNumber: string;
  prId?: string;
  date: string;
  materialId: string;
  warehouseId: string;
  qty: number;
  uom: UOM;
  quotations: RfqQuotationItem[];
  status: 'Open' | 'Evaluated' | 'Awarded';
}

export interface PurchaseOrder {
  id: string;
  docNumber: string;
  poType: 'VENDOR_PO' | 'CROP_PROCUREMENT';
  date: string;
  prId?: string;
  rfqId?: string;
  vendorId?: string;
  farmerId?: string;
  materialId: string;
  warehouseId: string;
  storageLocationId: string;
  qty: number;
  uom: UOM;
  qtyKg: number;
  unitPricePerKgInr: number;
  gstPercent: number;
  subtotalInr: number;
  gstAmountInr: number;
  totalAmountInr: number;
  expectedDate: string;
  status: 'Pending Approval' | 'Approved' | 'QC Passed' | 'QC Rejected' | 'Received' | 'Invoiced' | 'Paid';
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
}

export interface QualityInspection {
  id: string;
  docNumber: string;
  date: string;
  poId: string;
  poDocNumber: string;
  sourceType: 'FARMER' | 'VENDOR';
  farmerId?: string;
  vendorId?: string;
  materialId: string;
  inspectorName: string;
  moisturePercent: number;
  damagedGrainsPercent: number;
  impuritiesPercent: number;
  assignedGrade: QualityGrade;
  adjustedPricePerKgInr: number;
  decision: 'Accepted' | 'Rejected';
  remarks: string;
  grId?: string;
}

export interface InventoryBatch {
  id: string;
  batchNumber: string;
  materialId: string;
  warehouseId: string;
  storageLocationId: string;
  qtyKg: number;
  unitCostPerKgInr: number;
  grade?: QualityGrade;
  receivedDate: string;
  expiryDate: string;
  sourceDocNumber: string;
  status: 'Available' | 'Exhausted' | 'Expired';
}

export interface MaterialDocument {
  id: string;
  docNumber: string;
  movementType: 'GR' | 'GI' | 'TRANSFER' | 'PRODUCTION_CONSUME' | 'PRODUCTION_RECEIPT' | 'SALES_DELIVERY' | 'REVERSAL';
  date: string;
  materialId: string;
  batchId: string;
  batchNumber: string;
  fromWarehouseId?: string;
  fromLocationId?: string;
  toWarehouseId?: string;
  toLocationId?: string;
  qtyKg: number;
  unitCostPerKgInr: number;
  totalValueInr: number;
  referenceDocNumber: string;
  postedBy: string;
  reversedByDocNumber?: string;
  reversesDocNumber?: string;
  isReversed: boolean;
  notes?: string;
}

export interface Transporter {
  id: string;
  code: string;
  name: string;
  gstin: string;
  contactPerson: string;
  phone: string;
  ratePerKmInr: number;
  vehicles: Vehicle[];
}

export interface Vehicle {
  id: string;
  registrationNumber: string;
  vehicleType: 'Tractor-Trailer' | '10-Wheeler Truck' | '14-Wheeler Bulk' | 'Reefer Van';
  capacityMt: number;
  driverName: string;
  driverPhone: string;
  status: 'Available' | 'On Trip' | 'Maintenance';
}

export interface Shipment {
  id: string;
  docNumber: string;
  date: string;
  shipmentType: 'INBOUND_PROCUREMENT' | 'OUTBOUND_SALES' | 'INTER_WAREHOUSE';
  referenceDocNumber: string;
  transporterId: string;
  vehicleId: string;
  origin: string;
  destination: string;
  distanceKm: number;
  weightMt: number;
  ratePerKmInr: number;
  loadingChargesInr: number;
  totalFreightInr: number;
  status: 'Planned' | 'In Transit' | 'Delivered';
  etaDate: string;
}

export interface BillOfMaterials {
  id: string;
  code: string;
  finishedMaterialId: string;
  outputQtyKg: number;
  processingLossPercent: number;
  components: {
    materialId: string;
    qtyKg: number;
  }[];
  conversionCostPerOutputKgInr: number;
}

export interface ProductionOrder {
  id: string;
  docNumber: string;
  date: string;
  bomId: string;
  finishedMaterialId: string;
  warehouseId: string;
  storageLocationId: string;
  plannedOutputKg: number;
  actualOutputKg: number;
  status: 'Planned' | 'Materials Issued' | 'Completed';
  rawMaterialCostInr: number;
  conversionCostInr: number;
  totalCostInr: number;
  consumeDocNumber?: string;
  receiptDocNumber?: string;
  batchNumber?: string;
}

export interface SalesQuotation {
  id: string;
  docNumber: string;
  date: string;
  customerId: string;
  materialId: string;
  warehouseId: string;
  qty: number;
  uom: UOM;
  unitPricePerKgInr: number;
  gstPercent: number;
  totalAmountInr: number;
  validUntil: string;
  status: 'Open' | 'Converted' | 'Expired';
}

export interface SalesOrder {
  id: string;
  docNumber: string;
  date: string;
  quotationId?: string;
  customerId: string;
  materialId: string;
  warehouseId: string;
  storageLocationId: string;
  qty: number;
  uom: UOM;
  qtyKg: number;
  unitPricePerKgInr: number;
  gstPercent: number;
  isInterState: boolean;
  subtotalInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalAmountInr: number;
  deliveryDate: string;
  status: 'Confirmed' | 'Delivered' | 'Invoiced' | 'Paid';
  deliveryDocNumber?: string;
  invoiceId?: string;
}

export interface Invoice {
  id: string;
  docNumber: string;
  invoiceType: 'VENDOR_INVOICE' | 'SALES_INVOICE';
  date: string;
  dueDate: string;
  partyId: string;
  partyName: string;
  referenceDocNumber: string;
  subtotalInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  gstTotalInr: number;
  totalAmountInr: number;
  paidAmountInr: number;
  status: 'Posted' | 'Partially Paid' | 'Paid' | 'Reversed';
  threeWayMatched?: boolean;
  journalDocNumber?: string;
  isReversed: boolean;
  reversedByDocNumber?: string;
}

export interface Payment {
  id: string;
  docNumber: string;
  paymentType: 'FARMER_PAYMENT' | 'VENDOR_PAYMENT' | 'CUSTOMER_RECEIPT';
  date: string;
  partyId: string;
  partyName: string;
  referenceDocNumber: string;
  amountInr: number;
  mode: 'NEFT' | 'RTGS' | 'UPI' | 'IMPS' | 'Cheque';
  utrReference: string;
  journalDocNumber: string;
  status: 'Posted' | 'Reversed';
}

export interface GlAccount {
  code: string;
  name: string;
  category: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
}

export interface JournalLine {
  accountCode: string;
  accountName: string;
  debitInr: number;
  creditInr: number;
}

export interface JournalEntry {
  id: string;
  docNumber: string;
  date: string;
  sourceModule: string;
  referenceDocNumber: string;
  narration: string;
  lines: JournalLine[];
  totalDebitInr: number;
  totalCreditInr: number;
  postedBy: string;
  isReversed: boolean;
  reversesDocNumber?: string;
  reversedByDocNumber?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: UserRole;
  module: string;
  action: string;
  documentNumber: string;
  details: string;
  isSampleData?: boolean;
}

export interface DashboardSummary {
  totalProcurementInr: number;
  registeredFarmers: number;
  totalInventoryKg: number;
  totalInventoryValueInr: number;
  pendingPurchaseOrders: number;
  pendingInvoices: number;
  totalSalesInr: number;
  outstandingPayablesInr: number;
  outstandingReceivablesInr: number;
  farmerPayablesInr: number;
  lowStockCount: number;
  expiringSoonCount: number;
  monthlySeries: {
    month: string;
    procurementInr: number;
    salesInr: number;
  }[];
  cropProcurementBreakdown: {
    cropName: string;
    qtyKg: number;
    valueInr: number;
  }[];
}

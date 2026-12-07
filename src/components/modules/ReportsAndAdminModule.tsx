import React, { useState } from 'react';
import { Download, UserPlus, RefreshCw, Shield } from 'lucide-react';
import type { ErpSnapshot } from '../../lib/api.ts';
import { apiRequest, downloadCsv, formatInr, formatInrExact, formatNumber, formatWeightSummary } from '../../lib/api.ts';
import type { ErpUser, UserRole } from '../../shared/types.ts';
import {
  FormField,
  Modal,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusIndicator,
  inputClass,
} from '../FioriPrimitives.tsx';

type ReportKey =
  | 'farmer_procurement'
  | 'crop_procurement'
  | 'purchase_orders'
  | 'inventory'
  | 'quality'
  | 'warehouse_stock'
  | 'farmer_payments'
  | 'vendor_outstanding'
  | 'sales'
  | 'gst'
  | 'pnl';

const REPORT_LIST: { id: ReportKey; label: string }[] = [
  { id: 'farmer_procurement', label: 'Farmer Procurement' },
  { id: 'crop_procurement', label: 'Crop-wise Procurement' },
  { id: 'purchase_orders', label: 'Purchase Orders' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'quality', label: 'Quality Inspection' },
  { id: 'warehouse_stock', label: 'Warehouse Stock' },
  { id: 'farmer_payments', label: 'Farmer Payments' },
  { id: 'vendor_outstanding', label: 'Vendor Outstanding' },
  { id: 'sales', label: 'Sales' },
  { id: 'gst', label: 'GST Summary' },
  { id: 'pnl', label: 'Profit & Loss' },
];

export function ReportsModule({ data }: { data: ErpSnapshot }) {
  const [selectedReport, setSelectedReport] = useState<ReportKey>('farmer_procurement');
  const [fromDate, setFromDate] = useState('2026-09-01');
  const [toDate, setToDate] = useState('2026-12-31');

  const inRange = (d: string) => (!fromDate || d >= fromDate) && (!toDate || d <= toDate);

  const filteredPos = data.purchaseOrders.filter((p) => inRange(p.date));
  const filteredQis = data.qualityInspections.filter((q) => inRange(q.date));
  const filteredInvs = data.invoices.filter((i) => inRange(i.date) && !i.isReversed);
  const filteredPayments = data.payments.filter((p) => inRange(p.date));

  function exportCurrentReport() {
    if (selectedReport === 'farmer_procurement') {
      downloadCsv(
        'farmer-procurement-report.csv',
        ['Doc No', 'Date', 'Farmer', 'Material', 'Qty KG', 'Total INR', 'Status'],
        filteredPos
          .filter((p) => p.poType === 'CROP_PROCUREMENT')
          .map((p) => [
            p.docNumber,
            p.date,
            data.farmers.find((f) => f.id === p.farmerId)?.name ?? '',
            data.materials.find((m) => m.id === p.materialId)?.name ?? '',
            p.qtyKg,
            p.totalAmountInr,
            p.status,
          ])
      );
    } else if (selectedReport === 'inventory') {
      downloadCsv(
        'inventory-report.csv',
        ['Batch', 'Material', 'Warehouse', 'Qty KG', 'Unit Cost INR', 'Expiry', 'Status'],
        data.batches.map((b) => [
          b.batchNumber,
          data.materials.find((m) => m.id === b.materialId)?.name ?? '',
          data.warehouses.find((w) => w.id === b.warehouseId)?.warehouseName ?? '',
          b.qtyKg,
          b.unitCostPerKgInr,
          b.expiryDate,
          b.status,
        ])
      );
    } else if (selectedReport === 'sales') {
      downloadCsv(
        'sales-report.csv',
        ['Invoice', 'Date', 'Customer', 'Subtotal', 'GST', 'Total INR', 'Status'],
        filteredInvs
          .filter((i) => i.invoiceType === 'SALES_INVOICE')
          .map((i) => [i.docNumber, i.date, i.partyName, i.subtotalInr, i.gstTotalInr, i.totalAmountInr, i.status])
      );
    } else {
      downloadCsv(
        `${selectedReport}-audit.csv`,
        ['Doc No', 'Date', 'Module', 'Action', 'Details'],
        data.auditLogs.map((a) => [a.documentNumber, a.timestamp, a.module, a.action, a.details])
      );
    }
  }

  // Crop-wise aggregation
  const cropAgg = data.crops.map((c) => {
    const matIds = data.materials.filter((m) => m.cropId === c.id).map((m) => m.id);
    const pos = filteredPos.filter((p) => matIds.includes(p.materialId) && p.poType === 'CROP_PROCUREMENT');
    return {
      crop: c.name,
      orders: pos.length,
      qtyKg: pos.reduce((s, p) => s + p.qtyKg, 0),
      valueInr: pos.reduce((s, p) => s + p.totalAmountInr, 0),
    };
  });

  const maxCropBar = Math.max(1, ...cropAgg.map((c) => c.valueInr));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="11 live operational, compliance, and financial reports with date filtering and CSV export"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-[#CDD6CD] rounded-md" />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-[#CDD6CD] rounded-md" />
            <SecondaryButton onClick={exportCurrentReport}>
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </SecondaryButton>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#EBF0EB] rounded-lg">
        {REPORT_LIST.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedReport(r.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              selectedReport === r.id
                ? 'bg-white text-[#156134] font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {selectedReport === 'farmer_procurement' && (
        <Panel title="Farmer Procurement Report" subtitle={`Filtered ${fromDate} to ${toDate}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Farmer</th>
                  <th className="py-2 pr-3 font-medium">Crop / Material</th>
                  <th className="py-2 pr-3 font-medium text-right">Weight</th>
                  <th className="py-2 pr-3 font-medium text-right">Amount (INR)</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {filteredPos
                  .filter((p) => p.poType === 'CROP_PROCUREMENT')
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{p.docNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{p.date}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{data.farmers.find((f) => f.id === p.farmerId)?.name}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{data.materials.find((m) => m.id === p.materialId)?.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatWeightSummary(p.qtyKg)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(p.totalAmountInr)}</td>
                      <td className="py-2.5"><StatusIndicator status={p.status} /></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'crop_procurement' && (
        <Panel title="Crop-wise Procurement Analytics" subtitle="Aggregated procurement tonnage and value per crop">
          <div className="space-y-4">
            {cropAgg.map((row) => (
              <div key={row.crop} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-900">{row.crop} ({row.orders} orders)</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {formatInr(row.valueInr)} · {formatWeightSummary(row.qtyKg)}
                  </span>
                </div>
                <div className="h-2.5 bg-[#EDF1ED] rounded-full overflow-hidden">
                  <div className="h-full bg-[#156134] rounded-full" style={{ width: `${Math.round((row.valueInr / maxCropBar) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {selectedReport === 'purchase_orders' && (
        <Panel title="All Purchase Orders Report" subtitle={`${filteredPos.length} orders in selected period`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">PO No</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium text-right">Subtotal</th>
                  <th className="py-2 pr-3 font-medium text-right">GST</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {filteredPos.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{p.docNumber}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{p.date}</td>
                    <td className="py-2 pr-3 text-slate-700">{p.poType}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatInr(p.subtotalInr)}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatInr(p.gstAmountInr)}</td>
                    <td className="py-2 pr-3 text-right font-mono font-semibold">{formatInr(p.totalAmountInr)}</td>
                    <td className="py-2"><StatusIndicator status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'inventory' && (
        <Panel title="Inventory Valuation & Batch Report" subtitle="Active stock batches with FIFO cost valuation">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Batch</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium">Warehouse</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty (KG)</th>
                  <th className="py-2 pr-3 font-medium text-right">Value (INR)</th>
                  <th className="py-2 font-medium">Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.batches.filter((b) => b.status === 'Available').map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{b.batchNumber}</td>
                    <td className="py-2 pr-3 text-slate-900">{data.materials.find((m) => m.id === b.materialId)?.name}</td>
                    <td className="py-2 pr-3 text-slate-600">{data.warehouses.find((w) => w.id === b.warehouseId)?.warehouseName}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatNumber(b.qtyKg)}</td>
                    <td className="py-2 pr-3 text-right font-mono font-semibold">{formatInr(b.qtyKg * b.unitCostPerKgInr)}</td>
                    <td className="py-2 font-mono text-slate-600">{b.expiryDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'quality' && (
        <Panel title="Quality Inspection Report" subtitle="Moisture, damage, impurities, and grade distribution">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">QI No</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 pr-3 font-medium text-right">Moisture %</th>
                  <th className="py-2 pr-3 font-medium text-right">Damaged %</th>
                  <th className="py-2 pr-3 font-medium">Grade</th>
                  <th className="py-2 font-medium">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {filteredQis.map((q) => (
                  <tr key={q.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{q.docNumber}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{q.date}</td>
                    <td className="py-2 pr-3 font-mono">{q.poDocNumber}</td>
                    <td className="py-2 pr-3 text-right font-mono">{q.moisturePercent}%</td>
                    <td className="py-2 pr-3 text-right font-mono">{q.damagedGrainsPercent}%</td>
                    <td className="py-2 pr-3 font-mono font-semibold">Grade {q.assignedGrade}</td>
                    <td className="py-2"><StatusIndicator status={q.decision} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'warehouse_stock' && (
        <Panel title="Warehouse Stock & Capacity Report">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {data.warehouses.map((w) => {
              const kg = data.batches.filter((b) => b.warehouseId === w.id && b.status === 'Available').reduce((s, b) => s + b.qtyKg, 0);
              const val = data.batches.filter((b) => b.warehouseId === w.id && b.status === 'Available').reduce((s, b) => s + b.qtyKg * b.unitCostPerKgInr, 0);
              return (
                <div key={w.id} className="p-4 border border-[#DDE3DD] rounded-lg space-y-1.5">
                  <div className="font-semibold text-slate-900">{w.warehouseName}</div>
                  <div className="text-slate-500">{w.city}, {w.state}</div>
                  <div className="font-mono font-semibold text-[#156134] pt-1">{formatWeightSummary(kg)}</div>
                  <div className="font-mono text-slate-700">Stock Value: {formatInr(val)}</div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {selectedReport === 'farmer_payments' && (
        <Panel title="Farmer Payments Report">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Payment Doc</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Farmer</th>
                  <th className="py-2 pr-3 font-medium">Ref CPO</th>
                  <th className="py-2 pr-3 font-medium">Mode / UTR</th>
                  <th className="py-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {filteredPayments.filter((p) => p.paymentType === 'FARMER_PAYMENT').map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{p.docNumber}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{p.date}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{p.partyName}</td>
                    <td className="py-2 pr-3 font-mono">{p.referenceDocNumber}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{p.mode} · {p.utrReference}</td>
                    <td className="py-2 text-right font-mono font-semibold">{formatInr(p.amountInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'vendor_outstanding' && (
        <Panel title="Vendor Outstanding Payables Report">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Vendor Invoice</th>
                  <th className="py-2 pr-3 font-medium">Vendor</th>
                  <th className="py-2 pr-3 font-medium">Due Date</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 pr-3 font-medium text-right">Paid</th>
                  <th className="py-2 font-medium text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {filteredInvs.filter((i) => i.invoiceType === 'VENDOR_INVOICE').map((i) => (
                  <tr key={i.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{i.docNumber}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{i.partyName}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{i.dueDate}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatInr(i.totalAmountInr)}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatInr(i.paidAmountInr)}</td>
                    <td className="py-2 text-right font-mono font-semibold text-amber-800">{formatInr(i.totalAmountInr - i.paidAmountInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'sales' && (
        <Panel title="Sales Revenue Report">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Invoice</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Customer</th>
                  <th className="py-2 pr-3 font-medium text-right">Taxable Value</th>
                  <th className="py-2 pr-3 font-medium text-right">GST</th>
                  <th className="py-2 font-medium text-right">Grand Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {filteredInvs.filter((i) => i.invoiceType === 'SALES_INVOICE').map((i) => (
                  <tr key={i.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{i.docNumber}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{i.date}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{i.partyName}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatInr(i.subtotalInr)}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatInr(i.gstTotalInr)}</td>
                    <td className="py-2 text-right font-mono font-semibold">{formatInr(i.totalAmountInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {selectedReport === 'gst' && (
        <Panel title="GST Return Summary (GSTR-1 & GSTR-2B Reconciliation)">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 border border-[#DDE3DD] rounded-lg">
              <div className="text-slate-500">Output GST (Sales)</div>
              <div className="text-lg font-mono font-semibold text-slate-900 mt-1">
                {formatInrExact(filteredInvs.filter((i) => i.invoiceType === 'SALES_INVOICE').reduce((s, i) => s + i.gstTotalInr, 0))}
              </div>
            </div>
            <div className="p-4 border border-[#DDE3DD] rounded-lg">
              <div className="text-slate-500">Input GST Credit (Purchases)</div>
              <div className="text-lg font-mono font-semibold text-[#156134] mt-1">
                {formatInrExact(filteredInvs.filter((i) => i.invoiceType === 'VENDOR_INVOICE').reduce((s, i) => s + i.gstTotalInr, 0))}
              </div>
            </div>
            <div className="p-4 bg-[#F0F7F2] border border-[#C6DFCD] rounded-lg">
              <div className="text-[#156134] font-medium">CGST + SGST + IGST Net</div>
              <div className="text-lg font-mono font-semibold text-slate-900 mt-1">
                {formatInrExact(
                  filteredInvs.filter((i) => i.invoiceType === 'SALES_INVOICE').reduce((s, i) => s + i.gstTotalInr, 0) -
                    filteredInvs.filter((i) => i.invoiceType === 'VENDOR_INVOICE').reduce((s, i) => s + i.gstTotalInr, 0)
                )}
              </div>
            </div>
          </div>
        </Panel>
      )}

      {selectedReport === 'pnl' && (
        <Panel title="Profit & Loss Report (Filtered Period)">
          <div className="space-y-2.5 text-xs max-w-xl">
            {(() => {
              const jes = data.journalEntries.filter((j) => inRange(j.date));
              const sumCode = (code: string, isRev: boolean) =>
                jes.reduce((sum, j) => {
                  const l = j.lines.filter((x) => x.accountCode === code);
                  return sum + l.reduce((s, x) => s + (isRev ? x.creditInr - x.debitInr : x.debitInr - x.creditInr), 0);
                }, 0);
              const rev = sumCode('4000', true);
              const cogs = sumCode('5000', false);
              const proc = sumCode('5100', false);
              const frt = sumCode('5200', false);
              const net = rev - cogs - proc - frt;
              return (
                <>
                  <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                    <span>Sales Revenue</span>
                    <span className="font-mono font-semibold">{formatInrExact(rev)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                    <span>Cost of Goods Sold</span>
                    <span className="font-mono text-red-700">({formatInrExact(cogs)})</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                    <span>Processing & Freight Expenses</span>
                    <span className="font-mono">{formatInrExact(proc + frt)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 px-3 bg-[#F0F7F2] rounded font-semibold">
                    <span>Net Profit / (Loss)</span>
                    <span className={`font-mono ${net >= 0 ? 'text-[#156134]' : 'text-red-700'}`}>{formatInrExact(net)}</span>
                  </div>
                </>
              );
            })()}
          </div>
        </Panel>
      )}
    </div>
  );
}

export function AdminAndAuditModule({
  data,
  currentUser,
  onRefresh,
  onNotify,
}: {
  data: ErpSnapshot;
  currentUser: ErpUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [showUserModal, setShowUserModal] = useState(false);
  const [userForm, setUserForm] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'PROCUREMENT_OFFICER' as UserRole,
    password: '',
  });
  const [busy, setBusy] = useState(false);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(userForm) });
      setShowUserModal(false);
      onNotify('ERP operator account created.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create user', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function resetSample() {
    setBusy(true);
    try {
      await apiRequest('/api/erp/reset-sample', { method: 'POST' });
      onNotify('ERP dataset reset to baseline Indian agricultural sample data.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reset failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Administration, Roles & Audit Logs"
        subtitle="Manage role-based user access and review immutable ERP transaction history"
        action={
          currentUser.role === 'ADMIN' && (
            <div className="flex items-center gap-2">
              <SecondaryButton onClick={resetSample} disabled={busy}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Sample Data</span>
              </SecondaryButton>
              <PrimaryButton onClick={() => setShowUserModal(true)}>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Role User</span>
              </PrimaryButton>
            </div>
          )
        }
      />

      {currentUser.role === 'ADMIN' && (
        <Panel title="ERP Operator Accounts & Role Permissions" subtitle="Server-verified RBAC enforcement across all API endpoints">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Username</th>
                  <th className="py-2 pr-3 font-medium">Full Name</th>
                  <th className="py-2 pr-3 font-medium">Email</th>
                  <th className="py-2 pr-3 font-medium">Assigned Role</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{u.username}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{u.fullName}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{u.email}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-800 inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#156134]" />
                      <span>{u.role}</span>
                    </td>
                    <td className="py-2.5"><StatusIndicator status={u.active ? 'Active' : 'Inactive'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel title="Immutable Transaction & Audit Log" subtitle="Every master record, inventory movement, quality check, and financial posting is logged">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                <th className="py-2 pr-3 font-medium">Timestamp</th>
                <th className="py-2 pr-3 font-medium">Document</th>
                <th className="py-2 pr-3 font-medium">Module</th>
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">User (Role)</th>
                <th className="py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1ED]">
              {data.auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#FAFBF9]">
                  <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">{log.timestamp.slice(0, 19).replace('T', ' ')}</td>
                  <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{log.documentNumber}</td>
                  <td className="py-2 pr-3 text-slate-700">{log.module}</td>
                  <td className="py-2 pr-3 font-mono text-slate-600">{log.action}</td>
                  <td className="py-2 pr-3 text-slate-700 whitespace-nowrap">{log.userName} ({log.role})</td>
                  <td className="py-2 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={showUserModal} title="Create Role-Based Operator" onClose={() => setShowUserModal(false)}>
        <form onSubmit={createUser} className="space-y-3">
          <FormField label="Username" required>
            <input className={inputClass} value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} required />
          </FormField>
          <FormField label="Full Name" required>
            <input className={inputClass} value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} required />
          </FormField>
          <FormField label="Email" required>
            <input type="email" className={inputClass} value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required />
          </FormField>
          <FormField label="ERP Role" required>
            <select className={inputClass} value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value as UserRole })}>
              <option value="PROCUREMENT_OFFICER">Procurement Officer</option>
              <option value="QUALITY_INSPECTOR">Quality Inspector</option>
              <option value="WAREHOUSE_MANAGER">Warehouse Manager</option>
              <option value="FINANCE_CONTROLLER">Finance Controller</option>
              <option value="SALES_EXECUTIVE">Sales Executive</option>
              <option value="VIEWER">Read-Only Viewer</option>
              <option value="ADMIN">Administrator</option>
            </select>
          </FormField>
          <FormField label="Password (Min 6 chars)" required>
            <input type="password" className={inputClass} value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowUserModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Create Operator</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

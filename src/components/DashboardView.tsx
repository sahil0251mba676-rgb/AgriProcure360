import React, { useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  Bot,
  Package,
  Users,
  ShoppingCart,
  FileText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { ErpSnapshot } from '../lib/api.ts';
import { formatInr, formatWeightSummary, formatNumber } from '../lib/api.ts';
import { PageHeader, Panel, PrimaryButton, SecondaryButton, StatusIndicator } from './FioriPrimitives.tsx';

export function DashboardView({
  data,
  onNavigate,
  onOpenAgriBot,
}: {
  data: ErpSnapshot;
  onNavigate: (moduleId: string) => void;
  onOpenAgriBot: () => void;
}) {
  const { dashboard } = data;
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const lowStockMaterials = data.materials
    .map((m) => {
      const availKg = data.batches
        .filter((b) => b.materialId === m.id && b.status === 'Available')
        .reduce((s, b) => s + b.qtyKg, 0);
      return { ...m, availKg };
    })
    .filter((m) => m.availKg < m.minStockKg);

  const maxChartVal = Math.max(
    100000,
    ...dashboard.monthlySeries.flatMap((m) => [m.procurementInr, m.salesInr])
  );

  const maxCropVal = Math.max(
    100000,
    ...dashboard.cropProcurementBreakdown.map((c) => c.valueInr)
  );

  const kpis = [
    {
      label: 'Total Procurement',
      value: formatInr(dashboard.totalProcurementInr),
      sub: `${data.purchaseOrders.length} orders · Farmer + Vendor`,
      icon: ShoppingCart,
      target: 'procurement',
    },
    {
      label: 'Registered Farmers',
      value: String(dashboard.registeredFarmers),
      sub: `${formatNumber(data.farmers.reduce((s, f) => s + f.landAcres, 0), 1)} total acres`,
      icon: Users,
      target: 'farmers',
    },
    {
      label: 'Total Inventory',
      value: formatWeightSummary(dashboard.totalInventoryKg),
      sub: `Valuation ${formatInr(dashboard.totalInventoryValueInr)}`,
      icon: Package,
      target: 'inventory',
    },
    {
      label: 'Pending Purchase Orders',
      value: String(dashboard.pendingPurchaseOrders),
      sub: 'Awaiting approval, QC, or GR',
      icon: FileText,
      target: 'procurement',
    },
    {
      label: 'Pending Invoices',
      value: String(dashboard.pendingInvoices),
      sub: 'Open AR & AP documents',
      icon: FileText,
      target: 'finance',
    },
    {
      label: 'Total Sales Revenue',
      value: formatInr(dashboard.totalSalesInr),
      sub: `${data.salesOrders.length} sales orders`,
      icon: TrendingUp,
      target: 'sales',
    },
    {
      label: 'Outstanding Payments',
      value: formatInr(dashboard.outstandingPayablesInr),
      sub: `Receivables ${formatInr(dashboard.outstandingReceivablesInr)}`,
      icon: Wallet,
      target: 'finance',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Operations Overview"
        subtitle="Real-time procurement, quality, warehouse stock, sales, and general ledger metrics (includes baseline sample agricultural data)"
        action={
          <>
            <SecondaryButton onClick={() => onNavigate('reports')}>
              View All Reports
            </SecondaryButton>
            <PrimaryButton onClick={onOpenAgriBot}>
              <Bot className="w-3.5 h-3.5" />
              <span>Ask AgriBot</span>
            </PrimaryButton>
          </>
        }
      />

      {/* 7 Required KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => onNavigate(k.target)}
              className="text-left bg-white border border-[#DDE3DD] hover:border-[#156134]/50 rounded-lg p-4 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-medium truncate">{k.label}</span>
                <Icon className="w-4 h-4 text-[#156134] shrink-0" />
              </div>
              <div className="text-xl font-semibold text-slate-900 mt-2 tabular-nums font-mono truncate">
                {k.value}
              </div>
              <div className="text-xs text-slate-500 mt-1 truncate group-hover:text-[#156134] transition-colors">
                {k.sub}
              </div>
            </button>
          );
        })}

        <div className="bg-[#F0F7F2] border border-[#C6DFCD] rounded-lg p-4 flex flex-col justify-between">
          <div className="text-xs font-medium text-[#156134]">Stock & Expiry Watch</div>
          <div className="mt-2 flex items-baseline gap-4 tabular-nums font-mono">
            <div>
              <span className="text-xl font-semibold text-slate-900">{lowStockMaterials.length}</span>
              <span className="text-xs text-slate-600 ml-1">Low Stock</span>
            </div>
            <div>
              <span className="text-xl font-semibold text-slate-900">{dashboard.expiringSoonCount}</span>
              <span className="text-xs text-slate-600 ml-1">Expiring ≤30d</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="text-xs font-semibold text-[#156134] hover:underline text-left mt-1 cursor-pointer"
          >
            Inspect Inventory Batches →
          </button>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel
          title="Monthly Procurement vs. Sales (INR)"
          subtitle="Live aggregation across POs, Crop Procurement Orders, and Sales Invoices"
          className="lg:col-span-7"
        >
          {dashboard.monthlySeries.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No monthly transactions posted yet.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-6 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#156134] inline-block" />
                  <span>Procurement</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-[#65A30D] inline-block" />
                  <span>Sales Revenue</span>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 items-end h-52 pt-4 border-b border-[#EDF1ED] pb-2">
                {dashboard.monthlySeries.map((m) => {
                  const pHeight = Math.max(4, Math.round((m.procurementInr / maxChartVal) * 140));
                  const sHeight = Math.max(4, Math.round((m.salesInr / maxChartVal) * 140));
                  const isHover = hoveredMonth === m.month;
                  return (
                    <div
                      key={m.month}
                      onMouseEnter={() => setHoveredMonth(m.month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="flex flex-col items-center gap-2 relative"
                    >
                      {isHover && (
                        <div className="absolute -top-12 z-10 bg-slate-900 text-white text-[11px] rounded px-2 py-1 whitespace-nowrap shadow-md font-mono">
                          Proc: {formatInr(m.procurementInr)} · Sales: {formatInr(m.salesInr)}
                        </div>
                      )}
                      <div className="flex items-end gap-1.5 h-36">
                        <div
                          className="w-5 bg-[#156134] rounded-t-xs transition-opacity"
                          style={{ height: `${pHeight}px` }}
                          title={`Procurement: ${formatInr(m.procurementInr)}`}
                        />
                        <div
                          className="w-5 bg-[#65A30D] rounded-t-xs transition-opacity"
                          style={{ height: `${sHeight}px` }}
                          title={`Sales: ${formatInr(m.salesInr)}`}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-slate-600">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="Crop-wise Procurement Breakdown"
          subtitle="Total procured volume (KG/Qtl) and value by agricultural commodity"
          className="lg:col-span-5"
        >
          <div className="space-y-3.5">
            {dashboard.cropProcurementBreakdown.map((item) => {
              const pct = Math.max(6, Math.round((item.valueInr / maxCropVal) * 100));
              return (
                <div key={item.cropName} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate">{item.cropName}</span>
                    <span className="font-mono text-slate-700 shrink-0 ml-2">
                      {formatInr(item.valueInr)} · {formatWeightSummary(item.qtyKg)}
                    </span>
                  </div>
                  <div className="h-2 bg-[#EDF1ED] rounded-full overflow-hidden">
                    <div className="h-full bg-[#1B7A43] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* Connected End-to-End Business Workflows */}
      <Panel
        title="Connected S/4HANA Business Process Flows"
        subtitle="Jump directly to any stage; every posting updates inventory batches and general ledger journals automatically"
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="border border-[#DDE3DD] rounded-lg p-4 space-y-2.5 bg-[#FAFBF9]">
            <div className="text-xs font-semibold text-[#156134]">01. Farmer-to-Payment Cycle</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Farmer Registration → Crop Procurement → Quality Inspection → Goods Receipt → Inventory Update → Farmer Payment → Accounting Entry
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <SecondaryButton onClick={() => onNavigate('farmers')}>Farmers</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('procurement')}>Crop PO</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('quality')}>Quality Lab</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('finance')}>Farmer Pay</SecondaryButton>
            </div>
          </div>

          <div className="border border-[#DDE3DD] rounded-lg p-4 space-y-2.5 bg-[#FAFBF9]">
            <div className="text-xs font-semibold text-[#156134]">02. Procure-to-Pay (Vendor)</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Purchase Requisition → RFQ & Quote Comparison → Purchase Order → Goods Receipt → 3-Way Invoice Verification → Vendor Payment
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <SecondaryButton onClick={() => onNavigate('procurement')}>PR & RFQ</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('inventory')}>Goods Receipt</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('finance')}>3-Way Invoice</SecondaryButton>
            </div>
          </div>

          <div className="border border-[#DDE3DD] rounded-lg p-4 space-y-2.5 bg-[#FAFBF9]">
            <div className="text-xs font-semibold text-[#156134]">03. Plan-to-Cash (Milling & Sales)</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Production Order → Raw Material Consumption → Finished Goods → Sales Order → Delivery → GST Customer Invoice → Receipt
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <SecondaryButton onClick={() => onNavigate('production')}>Production</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('sales')}>Sales Orders</SecondaryButton>
              <SecondaryButton onClick={() => onNavigate('finance')}>AR Receipt</SecondaryButton>
            </div>
          </div>
        </div>
      </Panel>

      {/* Bottom Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel
          title="Low Stock Alerts"
          subtitle="Materials below minimum safety stock threshold"
          className="lg:col-span-5"
          action={
            <button
              type="button"
              onClick={() => onNavigate('procurement')}
              className="text-xs font-medium text-[#156134] hover:underline cursor-pointer"
            >
              Create PR →
            </button>
          }
        >
          {lowStockMaterials.length === 0 ? (
            <p className="text-xs text-slate-600 py-6 text-center">All materials are currently above minimum safety stock.</p>
          ) : (
            <div className="divide-y divide-[#EDF1ED]">
              {lowStockMaterials.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{m.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {m.code} · Min {formatNumber(m.minStockKg)} KG
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-semibold text-red-700">
                      {formatNumber(m.availKg)} KG
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                      <AlertTriangle className="w-3 h-3" />
                      <span>Reorder</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Recent ERP Transaction & Audit Log"
          subtitle="Latest automated and operator-posted business documents"
          className="lg:col-span-7"
          action={
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-medium text-[#156134] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full Audit Log</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Document</th>
                  <th className="py-2 pr-3 font-medium">Module</th>
                  <th className="py-2 pr-3 font-medium">Details</th>
                  <th className="py-2 font-medium text-right">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.auditLogs.slice(0, 6).map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 pr-3 font-mono font-medium text-[#156134] whitespace-nowrap">
                      {log.documentNumber}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700 whitespace-nowrap">{log.module}</td>
                    <td className="py-2.5 pr-3 text-slate-600 max-w-xs truncate">{log.details}</td>
                    <td className="py-2.5 text-right text-slate-500 whitespace-nowrap">{log.userName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      {/* Pending POs Quick Action Strip */}
      <Panel
        title="Active Procurement Pipeline"
        subtitle="Orders currently pending approval, lab inspection, or goods receipt"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                <th className="py-2 pr-3 font-medium">Doc No</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Supplier / Farmer</th>
                <th className="py-2 pr-3 font-medium">Material</th>
                <th className="py-2 pr-3 font-medium text-right">Qty</th>
                <th className="py-2 pr-3 font-medium text-right">Total (INR)</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1ED]">
              {data.purchaseOrders.slice(0, 6).map((po) => {
                const party =
                  po.poType === 'CROP_PROCUREMENT'
                    ? data.farmers.find((f) => f.id === po.farmerId)?.name
                    : data.vendors.find((v) => v.id === po.vendorId)?.name;
                const mat = data.materials.find((m) => m.id === po.materialId);
                return (
                  <tr key={po.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">{po.docNumber}</td>
                    <td className="py-2.5 pr-3 text-slate-600">
                      {po.poType === 'CROP_PROCUREMENT' ? 'Crop Procurement' : 'Vendor PO'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">{party || '-'}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{mat?.name || '-'}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">
                      {formatNumber(po.qty)} {po.uom}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-medium">
                      {formatInr(po.totalAmountInr)}
                    </td>
                    <td className="py-2.5">
                      <StatusIndicator status={po.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

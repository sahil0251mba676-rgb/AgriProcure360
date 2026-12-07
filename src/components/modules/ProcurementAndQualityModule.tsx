import React, { useState } from 'react';
import { Plus, Check, ClipboardCheck, Award } from 'lucide-react';
import type { ErpSnapshot } from '../../lib/api.ts';
import { apiRequest, formatInr, formatNumber } from '../../lib/api.ts';
import type { QualityGrade, UOM } from '../../shared/types.ts';
import {
  FormField,
  Modal,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusIndicator,
  TabBar,
  inputClass,
} from '../FioriPrimitives.tsx';

export function ProcurementAndQualityModule({
  data,
  initialTab = 'orders',
  onRefresh,
  onNotify,
}: {
  data: ErpSnapshot;
  initialTab?: 'pr' | 'rfq' | 'orders' | 'quality';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [showPrModal, setShowPrModal] = useState(false);
  const [showPoModal, setShowPoModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState<string | null>(null);
  const [showQiModal, setShowQiModal] = useState<string | null>(null);

  const [prForm, setPrForm] = useState({
    department: 'Procurement',
    materialId: data.materials[0]?.id ?? '',
    warehouseId: data.warehouses[0]?.id ?? '',
    qty: 50,
    uom: 'QUINTAL' as UOM,
    requiredByDate: '2026-12-15',
    notes: '',
  });

  const [poForm, setPoForm] = useState({
    poType: 'CROP_PROCUREMENT' as 'CROP_PROCUREMENT' | 'VENDOR_PO',
    farmerId: data.farmers[0]?.id ?? '',
    vendorId: data.vendors[0]?.id ?? '',
    materialId: data.materials[0]?.id ?? '',
    warehouseId: data.warehouses[0]?.id ?? '',
    storageLocationId: data.warehouses[0]?.storageLocations[0]?.id ?? '',
    qty: 100,
    uom: 'QUINTAL' as UOM,
    unitPricePerKgInr: data.materials[0]?.standardPricePerKgInr ?? 42.5,
    gstPercent: 0,
    expectedDate: '2026-12-10',
    notes: '',
  });

  const [quoteForm, setQuoteForm] = useState({
    vendorId: data.vendors[0]?.id ?? '',
    unitPricePerKgInr: 140,
    deliveryDays: 5,
    gstPercent: 18,
  });

  const [qiForm, setQiForm] = useState({
    moisturePercent: 11.5,
    damagedGrainsPercent: 1.0,
    impuritiesPercent: 0.5,
    assignedGrade: 'A' as QualityGrade,
    adjustedPricePerKgInr: 42.5,
    decision: 'Accepted' as 'Accepted' | 'Rejected',
    remarks: 'Moisture and grain purity within Grade A tolerance',
  });

  const [busy, setBusy] = useState(false);

  async function submitPr(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/purchase-requisitions', {
        method: 'POST',
        body: JSON.stringify({ ...prForm, qty: Number(prForm.qty) }),
      });
      setShowPrModal(false);
      onNotify('Purchase Requisition created.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create PR', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function convertPrToRfq(prId: string) {
    setBusy(true);
    try {
      await apiRequest('/api/rfqs', {
        method: 'POST',
        body: JSON.stringify({ prId }),
      });
      onNotify('RFQ generated from Purchase Requisition.');
      setTab('rfq');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create RFQ', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitQuotation(e: React.FormEvent) {
    e.preventDefault();
    if (!showQuoteModal) return;
    setBusy(true);
    try {
      await apiRequest(`/api/rfqs/${showQuoteModal}/quotations`, {
        method: 'POST',
        body: JSON.stringify({
          ...quoteForm,
          unitPricePerKgInr: Number(quoteForm.unitPricePerKgInr),
          deliveryDays: Number(quoteForm.deliveryDays),
          gstPercent: Number(quoteForm.gstPercent),
        }),
      });
      setShowQuoteModal(null);
      onNotify('Vendor quotation recorded for comparison.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record quote', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function awardRfq(rfqId: string, vendorId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ po: { docNumber: string } }>(`/api/rfqs/${rfqId}/award`, {
        method: 'POST',
        body: JSON.stringify({ vendorId }),
      });
      onNotify(`RFQ awarded and Purchase Order ${res.po.docNumber} created.`);
      setTab('orders');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to award RFQ', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitPo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({
          ...poForm,
          qty: Number(poForm.qty),
          unitPricePerKgInr: Number(poForm.unitPricePerKgInr),
          gstPercent: Number(poForm.gstPercent),
        }),
      });
      setShowPoModal(false);
      onNotify('Procurement Order created.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create order', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function approvePo(poId: string) {
    setBusy(true);
    try {
      await apiRequest(`/api/purchase-orders/${poId}/approve`, { method: 'POST' });
      onNotify('Purchase Order approved and ready for Quality Inspection / GR.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  function openInspectionForPo(poId: string) {
    const po = data.purchaseOrders.find((p) => p.id === poId);
    if (!po) return;
    setQiForm({
      moisturePercent: 11.5,
      damagedGrainsPercent: 1.0,
      impuritiesPercent: 0.4,
      assignedGrade: 'A',
      adjustedPricePerKgInr: po.unitPricePerKgInr,
      decision: 'Accepted',
      remarks: 'Moisture and purity inspected at receiving bay',
    });
    setShowQiModal(poId);
  }

  async function submitQi(e: React.FormEvent) {
    e.preventDefault();
    if (!showQiModal) return;
    setBusy(true);
    try {
      await apiRequest('/api/quality-inspections', {
        method: 'POST',
        body: JSON.stringify({
          poId: showQiModal,
          ...qiForm,
          moisturePercent: Number(qiForm.moisturePercent),
          damagedGrainsPercent: Number(qiForm.damagedGrainsPercent),
          impuritiesPercent: Number(qiForm.impuritiesPercent),
          adjustedPricePerKgInr: Number(qiForm.adjustedPricePerKgInr),
        }),
      });
      setShowQiModal(null);
      onNotify('Quality Inspection posted.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to post inspection', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function triggerGoodsReceipt(poId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ materialDoc: { docNumber: string } }>('/api/inventory/goods-receipt', {
        method: 'POST',
        body: JSON.stringify({ poId }),
      });
      onNotify(`Goods Receipt ${res.materialDoc.docNumber} posted to Inventory & GL.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Goods receipt failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  const approvedForQc = data.purchaseOrders.filter((p) => p.status === 'Approved');
  const selectedWh = data.warehouses.find((w) => w.id === poForm.warehouseId);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Procurement & Quality Management"
        subtitle="Manage Purchase Requisitions, RFQs, Vendor Quotations, Crop Procurement Orders, and Lab Quality Inspections"
        action={
          <div className="flex items-center gap-2">
            <SecondaryButton onClick={() => setShowPrModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>New PR</span>
            </SecondaryButton>
            <PrimaryButton onClick={() => setShowPoModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>New Procurement Order</span>
            </PrimaryButton>
          </div>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'orders', label: 'Purchase & Crop Orders', count: data.purchaseOrders.length },
          { id: 'pr', label: 'Purchase Requisitions', count: data.purchaseRequisitions.length },
          { id: 'rfq', label: 'RFQ & Quote Comparison', count: data.rfqs.length },
          { id: 'quality', label: 'Quality Lab Inspections', count: data.qualityInspections.length },
        ]}
      />

      {tab === 'orders' && (
        <Panel
          title="Purchase Orders & Crop Procurement Orders"
          subtitle="Approve orders, run Lab Quality Inspection, and post Goods Receipt directly into Inventory & Accounting"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Doc No</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium">Farmer / Vendor</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty</th>
                  <th className="py-2 pr-3 font-medium text-right">Total (INR)</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.purchaseOrders.map((po) => {
                  const party =
                    po.poType === 'CROP_PROCUREMENT'
                      ? data.farmers.find((f) => f.id === po.farmerId)?.name
                      : data.vendors.find((v) => v.id === po.vendorId)?.name;
                  const mat = data.materials.find((m) => m.id === po.materialId);
                  return (
                    <tr key={po.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{po.docNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{po.date}</td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {po.poType === 'CROP_PROCUREMENT' ? 'Farmer Crop' : 'Vendor PO'}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{party}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{mat?.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        {formatNumber(po.qty)} {po.uom}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                        {formatInr(po.totalAmountInr)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusIndicator status={po.status} />
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                        {po.status === 'Pending Approval' && (
                          <PrimaryButton onClick={() => approvePo(po.id)} disabled={busy}>
                            <Check className="w-3 h-3" />
                            <span>Approve</span>
                          </PrimaryButton>
                        )}
                        {po.status === 'Approved' && (
                          <SecondaryButton onClick={() => openInspectionForPo(po.id)} disabled={busy}>
                            <ClipboardCheck className="w-3 h-3" />
                            <span>Inspect QC</span>
                          </SecondaryButton>
                        )}
                        {(po.status === 'QC Passed' || (po.poType === 'VENDOR_PO' && po.status === 'Approved')) && (
                          <PrimaryButton onClick={() => triggerGoodsReceipt(po.id)} disabled={busy}>
                            <span>Post GR</span>
                          </PrimaryButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'pr' && (
        <Panel title="Purchase Requisitions (PR)" subtitle="Internal material requests converted to RFQs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">PR Number</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium">Warehouse</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty</th>
                  <th className="py-2 pr-3 font-medium text-right">Est. Value</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.purchaseRequisitions.map((pr) => {
                  const mat = data.materials.find((m) => m.id === pr.materialId);
                  const wh = data.warehouses.find((w) => w.id === pr.warehouseId);
                  return (
                    <tr key={pr.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{pr.docNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{pr.date}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{mat?.name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{wh?.warehouseName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{pr.qty} {pr.uom}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatInr(pr.estimatedAmountInr)}</td>
                      <td className="py-2.5 pr-3"><StatusIndicator status={pr.status} /></td>
                      <td className="py-2.5 text-right">
                        {pr.status === 'Open' && (
                          <PrimaryButton onClick={() => convertPrToRfq(pr.id)} disabled={busy}>
                            Create RFQ
                          </PrimaryButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'rfq' && (
        <div className="space-y-4">
          {data.rfqs.map((rfq) => {
            const mat = data.materials.find((m) => m.id === rfq.materialId);
            const sortedQuotes = [...rfq.quotations].sort((a, b) => a.unitPricePerKgInr - b.unitPricePerKgInr);
            return (
              <Panel
                key={rfq.id}
                title={`${rfq.docNumber} — ${mat?.name} (${rfq.qty} ${rfq.uom})`}
                subtitle={`Date: ${rfq.date} · Status: ${rfq.status}`}
                action={
                  rfq.status !== 'Awarded' ? (
                    <SecondaryButton onClick={() => setShowQuoteModal(rfq.id)}>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Vendor Quote</span>
                    </SecondaryButton>
                  ) : null
                }
              >
                {sortedQuotes.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">No vendor quotations logged yet. Add quotes to compare prices & lead times.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                          <th className="py-2 pr-3 font-medium">Vendor</th>
                          <th className="py-2 pr-3 font-medium text-right">Rate / KG</th>
                          <th className="py-2 pr-3 font-medium text-right">GST %</th>
                          <th className="py-2 pr-3 font-medium text-right">Lead Time</th>
                          <th className="py-2 pr-3 font-medium">Selection</th>
                          <th className="py-2 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF1ED]">
                        {sortedQuotes.map((q, idx) => {
                          const v = data.vendors.find((ven) => ven.id === q.vendorId);
                          return (
                            <tr key={q.vendorId} className={q.selected ? 'bg-[#F0F7F2]' : ''}>
                              <td className="py-2.5 pr-3 font-medium text-slate-900">
                                {v?.name}
                                {idx === 0 && !q.selected && (
                                  <span className="ml-2 text-[11px] font-semibold text-[#156134]">Lowest Quote</span>
                                )}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono font-semibold">₹{formatNumber(q.unitPricePerKgInr, 2)}</td>
                              <td className="py-2.5 pr-3 text-right font-mono">{q.gstPercent}%</td>
                              <td className="py-2.5 pr-3 text-right font-mono">{q.deliveryDays} days</td>
                              <td className="py-2.5 pr-3">
                                <StatusIndicator status={q.selected ? 'Awarded' : 'Evaluated'} />
                              </td>
                              <td className="py-2.5 text-right">
                                {rfq.status !== 'Awarded' && (
                                  <PrimaryButton onClick={() => awardRfq(rfq.id, q.vendorId)} disabled={busy}>
                                    <Award className="w-3.5 h-3.5" />
                                    <span>Award & Create PO</span>
                                  </PrimaryButton>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      {tab === 'quality' && (
        <div className="space-y-5">
          {approvedForQc.length > 0 && (
            <Panel title="Orders Awaiting Quality Inspection" subtitle="Approved orders ready for moisture, damage, impurity, and grade evaluation">
              <div className="flex flex-wrap gap-3">
                {approvedForQc.map((po) => {
                  const mat = data.materials.find((m) => m.id === po.materialId);
                  return (
                    <div key={po.id} className="p-3 bg-[#FAFBF9] border border-[#DDE3DD] rounded-lg flex items-center gap-4">
                      <div className="text-xs">
                        <div className="font-mono font-semibold text-slate-900">{po.docNumber}</div>
                        <div className="text-slate-600">{mat?.name} · {po.qty} {po.uom}</div>
                      </div>
                      <PrimaryButton onClick={() => openInspectionForPo(po.id)}>
                        Record QC Inspection
                      </PrimaryButton>
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}

          <Panel title="Quality Inspection Register" subtitle="Moisture %, damaged grains %, impurities %, Grade A/B/C, and acceptance decision">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">QI Number</th>
                    <th className="py-2 pr-3 font-medium">Source Order</th>
                    <th className="py-2 pr-3 font-medium">Material</th>
                    <th className="py-2 pr-3 font-medium text-right">Moisture</th>
                    <th className="py-2 pr-3 font-medium text-right">Damaged</th>
                    <th className="py-2 pr-3 font-medium text-right">Impurities</th>
                    <th className="py-2 pr-3 font-medium">Grade</th>
                    <th className="py-2 pr-3 font-medium text-right">Adj. Rate/KG</th>
                    <th className="py-2 font-medium">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1ED]">
                  {data.qualityInspections.map((qi) => {
                    const mat = data.materials.find((m) => m.id === qi.materialId);
                    return (
                      <tr key={qi.id} className="hover:bg-[#FAFBF9]">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{qi.docNumber}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-700">{qi.poDocNumber}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{mat?.name}</td>
                        <td className="py-2.5 pr-3 text-right font-mono">{qi.moisturePercent}%</td>
                        <td className="py-2.5 pr-3 text-right font-mono">{qi.damagedGrainsPercent}%</td>
                        <td className="py-2.5 pr-3 text-right font-mono">{qi.impuritiesPercent}%</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">Grade {qi.assignedGrade}</td>
                        <td className="py-2.5 pr-3 text-right font-mono">₹{formatNumber(qi.adjustedPricePerKgInr, 2)}</td>
                        <td className="py-2.5">
                          <StatusIndicator status={qi.decision} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* New PR Modal */}
      <Modal open={showPrModal} title="Create Purchase Requisition" onClose={() => setShowPrModal(false)}>
        <form onSubmit={submitPr} className="space-y-3">
          <FormField label="Department" required>
            <input className={inputClass} value={prForm.department} onChange={(e) => setPrForm({ ...prForm, department: e.target.value })} required />
          </FormField>
          <FormField label="Material" required>
            <select className={inputClass} value={prForm.materialId} onChange={(e) => setPrForm({ ...prForm, materialId: e.target.value })}>
              {data.materials.map((m) => (
                <option key={m.id} value={m.id}>{m.code} — {m.name}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Destination Warehouse" required>
            <select className={inputClass} value={prForm.warehouseId} onChange={(e) => setPrForm({ ...prForm, warehouseId: e.target.value })}>
              {data.warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.warehouseName}</option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Quantity" required>
              <input type="number" step="0.1" className={inputClass} value={prForm.qty} onChange={(e) => setPrForm({ ...prForm, qty: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Unit of Measure" required>
              <select className={inputClass} value={prForm.uom} onChange={(e) => setPrForm({ ...prForm, uom: e.target.value as UOM })}>
                <option value="KG">KG</option>
                <option value="QUINTAL">Quintal (100 KG)</option>
                <option value="MT">Metric Ton (1000 KG)</option>
              </select>
            </FormField>
          </div>
          <FormField label="Required By Date" required>
            <input type="date" className={inputClass} value={prForm.requiredByDate} onChange={(e) => setPrForm({ ...prForm, requiredByDate: e.target.value })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowPrModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Create PR</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* New PO / Crop Procurement Modal */}
      <Modal open={showPoModal} title="Create Procurement Order" onClose={() => setShowPoModal(false)} wide>
        <form onSubmit={submitPo} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Order Type" required>
              <select className={inputClass} value={poForm.poType} onChange={(e) => setPoForm({ ...poForm, poType: e.target.value as typeof poForm.poType })}>
                <option value="CROP_PROCUREMENT">Farmer Crop Procurement Order</option>
                <option value="VENDOR_PO">Vendor Purchase Order</option>
              </select>
            </FormField>
            {poForm.poType === 'CROP_PROCUREMENT' ? (
              <FormField label="Farmer" required>
                <select className={inputClass} value={poForm.farmerId} onChange={(e) => setPoForm({ ...poForm, farmerId: e.target.value })}>
                  {data.farmers.map((f) => (
                    <option key={f.id} value={f.id}>{f.code} — {f.name} ({f.district})</option>
                  ))}
                </select>
              </FormField>
            ) : (
              <FormField label="Vendor" required>
                <select className={inputClass} value={poForm.vendorId} onChange={(e) => setPoForm({ ...poForm, vendorId: e.target.value })}>
                  {data.vendors.map((v) => (
                    <option key={v.id} value={v.id}>{v.code} — {v.name}</option>
                  ))}
                </select>
              </FormField>
            )}
            <FormField label="Material" required>
              <select
                className={inputClass}
                value={poForm.materialId}
                onChange={(e) => {
                  const mat = data.materials.find((m) => m.id === e.target.value);
                  setPoForm({
                    ...poForm,
                    materialId: e.target.value,
                    unitPricePerKgInr: mat?.standardPricePerKgInr ?? poForm.unitPricePerKgInr,
                    gstPercent: mat?.gstRatePercent ?? 0,
                  });
                }}
              >
                {data.materials.map((m) => (
                  <option key={m.id} value={m.id}>{m.code} — {m.name}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Receiving Warehouse" required>
              <select
                className={inputClass}
                value={poForm.warehouseId}
                onChange={(e) => {
                  const wh = data.warehouses.find((w) => w.id === e.target.value);
                  setPoForm({
                    ...poForm,
                    warehouseId: e.target.value,
                    storageLocationId: wh?.storageLocations[0]?.id ?? '',
                  });
                }}
              >
                {data.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.warehouseName}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Storage Location" required>
              <select className={inputClass} value={poForm.storageLocationId} onChange={(e) => setPoForm({ ...poForm, storageLocationId: e.target.value })}>
                {(selectedWh?.storageLocations ?? []).map((l) => (
                  <option key={l.id} value={l.id}>{l.code} — {l.name}</option>
                ))}
              </select>
            </FormField>
            <div className="grid grid-cols-2 gap-2">
              <FormField label="Quantity" required>
                <input type="number" step="0.1" className={inputClass} value={poForm.qty} onChange={(e) => setPoForm({ ...poForm, qty: Number(e.target.value) })} required />
              </FormField>
              <FormField label="UOM" required>
                <select className={inputClass} value={poForm.uom} onChange={(e) => setPoForm({ ...poForm, uom: e.target.value as UOM })}>
                  <option value="KG">KG</option>
                  <option value="QUINTAL">Quintal</option>
                  <option value="MT">MT</option>
                </select>
              </FormField>
            </div>
            <FormField label="Rate per KG (INR)" required>
              <input type="number" step="0.5" className={inputClass} value={poForm.unitPricePerKgInr} onChange={(e) => setPoForm({ ...poForm, unitPricePerKgInr: Number(e.target.value) })} required />
            </FormField>
            <FormField label="GST %">
              <input type="number" className={inputClass} value={poForm.gstPercent} onChange={(e) => setPoForm({ ...poForm, gstPercent: Number(e.target.value) })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowPoModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Create Order</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Vendor Quote Modal */}
      <Modal open={Boolean(showQuoteModal)} title="Record Vendor Quotation" onClose={() => setShowQuoteModal(null)}>
        <form onSubmit={submitQuotation} className="space-y-3">
          <FormField label="Vendor" required>
            <select className={inputClass} value={quoteForm.vendorId} onChange={(e) => setQuoteForm({ ...quoteForm, vendorId: e.target.value })}>
              {data.vendors.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Rate / KG (INR)" required>
              <input type="number" step="0.5" className={inputClass} value={quoteForm.unitPricePerKgInr} onChange={(e) => setQuoteForm({ ...quoteForm, unitPricePerKgInr: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Delivery Days" required>
              <input type="number" className={inputClass} value={quoteForm.deliveryDays} onChange={(e) => setQuoteForm({ ...quoteForm, deliveryDays: Number(e.target.value) })} required />
            </FormField>
            <FormField label="GST %" required>
              <input type="number" className={inputClass} value={quoteForm.gstPercent} onChange={(e) => setQuoteForm({ ...quoteForm, gstPercent: Number(e.target.value) })} required />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowQuoteModal(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Save Quotation</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Quality Inspection Modal */}
      <Modal open={Boolean(showQiModal)} title="Quality Lab Inspection" onClose={() => setShowQiModal(null)}>
        <form onSubmit={submitQi} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Moisture %" required>
              <input type="number" step="0.1" className={inputClass} value={qiForm.moisturePercent} onChange={(e) => setQiForm({ ...qiForm, moisturePercent: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Damaged Grains %" required>
              <input type="number" step="0.1" className={inputClass} value={qiForm.damagedGrainsPercent} onChange={(e) => setQiForm({ ...qiForm, damagedGrainsPercent: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Impurities %" required>
              <input type="number" step="0.1" className={inputClass} value={qiForm.impuritiesPercent} onChange={(e) => setQiForm({ ...qiForm, impuritiesPercent: Number(e.target.value) })} required />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Assigned Grade" required>
              <select className={inputClass} value={qiForm.assignedGrade} onChange={(e) => setQiForm({ ...qiForm, assignedGrade: e.target.value as QualityGrade })}>
                <option value="A">Grade A (Premium)</option>
                <option value="B">Grade B (Standard)</option>
                <option value="C">Grade C (Fair)</option>
              </select>
            </FormField>
            <FormField label="Adjusted Rate/KG (INR)" required>
              <input type="number" step="0.5" className={inputClass} value={qiForm.adjustedPricePerKgInr} onChange={(e) => setQiForm({ ...qiForm, adjustedPricePerKgInr: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Decision" required>
              <select className={inputClass} value={qiForm.decision} onChange={(e) => setQiForm({ ...qiForm, decision: e.target.value as 'Accepted' | 'Rejected' })}>
                <option value="Accepted">Accepted</option>
                <option value="Rejected">Rejected</option>
              </select>
            </FormField>
          </div>
          <FormField label="Lab Remarks">
            <input className={inputClass} value={qiForm.remarks} onChange={(e) => setQiForm({ ...qiForm, remarks: e.target.value })} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowQiModal(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Post Inspection</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import React, { useState } from 'react';
import { ArrowLeftRight, PackagePlus, PackageMinus, RotateCcw, Plus } from 'lucide-react';
import type { ErpSnapshot } from '../../lib/api.ts';
import { apiRequest, formatInr, formatNumber, formatWeightSummary } from '../../lib/api.ts';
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

export function InventoryAndWarehouseModule({
  data,
  initialTab = 'overview',
  onRefresh,
  onNotify,
}: {
  data: ErpSnapshot;
  initialTab?: 'overview' | 'batches' | 'documents' | 'warehouses';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [showGrModal, setShowGrModal] = useState(false);
  const [showGiModal, setShowGiModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showWhModal, setShowWhModal] = useState(false);
  const [showLocModal, setShowLocModal] = useState<string | null>(null);

  const grEligibleOrders = data.purchaseOrders.filter(
    (p) => p.status === 'QC Passed' || (p.poType === 'VENDOR_PO' && p.status === 'Approved')
  );
  const availableBatches = data.batches.filter((b) => b.status === 'Available' && b.qtyKg > 0);

  const [grPoId, setGrPoId] = useState(grEligibleOrders[0]?.id ?? '');
  const [grNotes, setGrNotes] = useState('');

  const [giBatchId, setGiBatchId] = useState(availableBatches[0]?.id ?? '');
  const [giQtyKg, setGiQtyKg] = useState(100);
  const [giNotes, setGiNotes] = useState('Internal mill consumption');

  const [trBatchId, setTrBatchId] = useState(availableBatches[0]?.id ?? '');
  const [trWhId, setTrWhId] = useState(data.warehouses[0]?.id ?? '');
  const [trLocId, setTrLocId] = useState(data.warehouses[0]?.storageLocations[0]?.id ?? '');
  const [trQtyKg, setTrQtyKg] = useState(500);

  const [whForm, setWhForm] = useState({
    plantName: '',
    warehouseName: '',
    city: '',
    state: 'Punjab',
    capacityMt: 2000,
    initialLocationName: 'Main Silo Bay',
    initialLocationZone: 'Ambient Silo' as 'Ambient Silo' | 'Cold Storage' | 'Dry Bagged' | 'Finished Dispatch' | 'Quarantine',
  });

  const [locForm, setLocForm] = useState({
    name: '',
    zoneType: 'Dry Bagged' as 'Ambient Silo' | 'Cold Storage' | 'Dry Bagged' | 'Finished Dispatch' | 'Quarantine',
    capacityMt: 500,
  });

  const [busy, setBusy] = useState(false);

  async function submitGr(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ materialDoc: { docNumber: string }; batch: { batchNumber: string } }>(
        '/api/inventory/goods-receipt',
        { method: 'POST', body: JSON.stringify({ poId: grPoId, notes: grNotes }) }
      );
      setShowGrModal(false);
      onNotify(`Posted Goods Receipt ${res.materialDoc.docNumber} · Batch ${res.batch.batchNumber}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Goods Receipt failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitGi(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ materialDoc: { docNumber: string } }>('/api/inventory/goods-issue', {
        method: 'POST',
        body: JSON.stringify({ batchId: giBatchId, qtyKg: Number(giQtyKg), notes: giNotes }),
      });
      setShowGiModal(false);
      onNotify(`Posted Goods Issue ${res.materialDoc.docNumber}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Goods Issue failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ materialDoc: { docNumber: string } }>('/api/inventory/stock-transfer', {
        method: 'POST',
        body: JSON.stringify({
          batchId: trBatchId,
          toWarehouseId: trWhId,
          toLocationId: trLocId,
          qtyKg: Number(trQtyKg),
        }),
      });
      setShowTransferModal(false);
      onNotify(`Posted Stock Transfer ${res.materialDoc.docNumber}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Transfer failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function reverseDoc(mdocId: string) {
    setBusy(true);
    try {
      const rev = await apiRequest<{ docNumber: string }>(`/api/inventory/material-documents/${mdocId}/reverse`, {
        method: 'POST',
      });
      onNotify(`Posted Reversal Material Document ${rev.docNumber}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reversal failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitWh(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/warehouses', {
        method: 'POST',
        body: JSON.stringify({ ...whForm, capacityMt: Number(whForm.capacityMt) }),
      });
      setShowWhModal(false);
      onNotify('New Plant & Warehouse created.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add warehouse', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitLoc(e: React.FormEvent) {
    e.preventDefault();
    if (!showLocModal) return;
    setBusy(true);
    try {
      await apiRequest(`/api/warehouses/${showLocModal}/locations`, {
        method: 'POST',
        body: JSON.stringify({ ...locForm, capacityMt: Number(locForm.capacityMt) }),
      });
      setShowLocModal(null);
      onNotify('Storage location added.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add location', 'error');
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const soonDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const trTargetWh = data.warehouses.find((w) => w.id === trWhId);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory & Warehouse Management"
        subtitle="Batch-tracked Goods Receipt, Goods Issue, Inter-Warehouse Transfers, Expiry Monitoring, and Storage Locations"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton onClick={() => setShowGiModal(true)} disabled={availableBatches.length === 0}>
              <PackageMinus className="w-3.5 h-3.5" />
              <span>Goods Issue</span>
            </SecondaryButton>
            <SecondaryButton onClick={() => setShowTransferModal(true)} disabled={availableBatches.length === 0}>
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Stock Transfer</span>
            </SecondaryButton>
            <PrimaryButton
              onClick={() => {
                setGrPoId(grEligibleOrders[0]?.id ?? '');
                setShowGrModal(true);
              }}
              disabled={grEligibleOrders.length === 0}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>Post Goods Receipt ({grEligibleOrders.length})</span>
            </PrimaryButton>
          </div>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Stock Overview', count: data.materials.length },
          { id: 'batches', label: 'Batches & Expiry Tracking', count: availableBatches.length },
          { id: 'documents', label: 'Material Documents', count: data.materialDocuments.length },
          { id: 'warehouses', label: 'Warehouses & Locations', count: data.warehouses.length },
        ]}
      />

      {tab === 'overview' && (
        <Panel title="Real-Time Stock Overview by Material" subtitle="Aggregated across all warehouses in KG, Quintal, and Metric Tons">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Material Code</th>
                  <th className="py-2 pr-3 font-medium">Description</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium text-right">Stock (KG)</th>
                  <th className="py-2 pr-3 font-medium text-right">Quintals / MT</th>
                  <th className="py-2 pr-3 font-medium text-right">Inventory Value</th>
                  <th className="py-2 font-medium">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.materials.map((m) => {
                  const matBatches = data.batches.filter((b) => b.materialId === m.id && b.status === 'Available');
                  const qtyKg = matBatches.reduce((s, b) => s + b.qtyKg, 0);
                  const valInr = matBatches.reduce((s, b) => s + b.qtyKg * b.unitCostPerKgInr, 0);
                  const isLow = qtyKg < m.minStockKg;
                  return (
                    <tr key={m.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{m.code}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{m.name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{m.type.replace('_', ' ')}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatNumber(qtyKg)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-slate-700">{formatWeightSummary(qtyKg)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold text-slate-900">{formatInr(valInr)}</td>
                      <td className="py-2.5">
                        <StatusIndicator status={isLow ? 'Pending Reorder' : 'Active'} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'batches' && (
        <Panel title="Batch Management & Expiry Tracking" subtitle="FEFO/FIFO lots with Grade, Storage Location, and shelf-life expiry alerts">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Batch No</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium">Warehouse / Location</th>
                  <th className="py-2 pr-3 font-medium">Grade</th>
                  <th className="py-2 pr-3 font-medium text-right">Available (KG)</th>
                  <th className="py-2 pr-3 font-medium text-right">Unit Cost</th>
                  <th className="py-2 pr-3 font-medium">Expiry Date</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.batches.map((b) => {
                  const mat = data.materials.find((m) => m.id === b.materialId);
                  const wh = data.warehouses.find((w) => w.id === b.warehouseId);
                  const loc = wh?.storageLocations.find((l) => l.id === b.storageLocationId);
                  const isExpiring = b.status === 'Available' && b.expiryDate <= soonDate;
                  const isExpired = b.expiryDate < today;
                  return (
                    <tr key={b.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{b.batchNumber}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{mat?.name}</td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {wh?.code} / {loc?.name}
                      </td>
                      <td className="py-2.5 pr-3 font-mono">Grade {b.grade ?? 'A'}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatNumber(b.qtyKg)} KG</td>
                      <td className="py-2.5 pr-3 text-right font-mono">₹{formatNumber(b.unitCostPerKgInr, 2)}</td>
                      <td className={`py-2.5 pr-3 font-mono ${isExpired ? 'text-red-700 font-semibold' : isExpiring ? 'text-amber-700 font-semibold' : 'text-slate-600'}`}>
                        {b.expiryDate} {isExpiring && !isExpired ? '(≤30d)' : ''}
                      </td>
                      <td className="py-2.5">
                        <StatusIndicator status={isExpired ? 'Expired' : b.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'documents' && (
        <Panel
          title="Material Documents Ledger"
          subtitle="Immutable inventory movement history — reverse posted documents instead of deleting"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Doc No</th>
                  <th className="py-2 pr-3 font-medium">Movement</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium">Batch</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty (KG)</th>
                  <th className="py-2 pr-3 font-medium text-right">Value (INR)</th>
                  <th className="py-2 pr-3 font-medium">Ref Doc</th>
                  <th className="py-2 font-medium text-right">Reversal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.materialDocuments.map((doc) => {
                  const mat = data.materials.find((m) => m.id === doc.materialId);
                  return (
                    <tr key={doc.id} className={doc.isReversed ? 'opacity-60 bg-slate-50' : 'hover:bg-[#FAFBF9]'}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{doc.docNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">{doc.movementType}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{doc.date}</td>
                      <td className="py-2.5 pr-3 text-slate-900">{mat?.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{doc.batchNumber}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatNumber(doc.qtyKg)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-medium">{formatInr(doc.totalValueInr)}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{doc.referenceDocNumber}</td>
                      <td className="py-2.5 text-right">
                        {doc.isReversed ? (
                          <span className="font-mono text-[11px] text-red-700">Reversed by {doc.reversedByDocNumber}</span>
                        ) : doc.movementType !== 'REVERSAL' && doc.movementType !== 'TRANSFER' ? (
                          <SecondaryButton onClick={() => reverseDoc(doc.id)} disabled={busy}>
                            <RotateCcw className="w-3 h-3" />
                            <span>Reverse</span>
                          </SecondaryButton>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'warehouses' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <PrimaryButton onClick={() => setShowWhModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Warehouse</span>
            </PrimaryButton>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {data.warehouses.map((wh) => {
              const whBatches = data.batches.filter((b) => b.warehouseId === wh.id && b.status === 'Available');
              const usedMt = whBatches.reduce((s, b) => s + b.qtyKg, 0) / 1000;
              const utilPct = Math.min(100, Math.round((usedMt / wh.capacityMt) * 100));
              const inboundCount = data.materialDocuments.filter((d) => d.toWarehouseId === wh.id).length;
              const outboundCount = data.materialDocuments.filter((d) => d.fromWarehouseId === wh.id).length;

              return (
                <Panel
                  key={wh.id}
                  title={wh.warehouseName}
                  subtitle={`${wh.code} · ${wh.city}, ${wh.state}`}
                  action={
                    <SecondaryButton onClick={() => setShowLocModal(wh.id)}>
                      <Plus className="w-3 h-3" />
                      <span>Bin</span>
                    </SecondaryButton>
                  }
                >
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600">Capacity Utilization</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatNumber(usedMt, 1)} / {formatNumber(wh.capacityMt)} MT ({utilPct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-[#EDF1ED] rounded-full overflow-hidden">
                        <div className="h-full bg-[#156134] rounded-full" style={{ width: `${utilPct}%` }} />
                      </div>
                    </div>

                    <div className="flex justify-between py-2 border-y border-[#EDF1ED] text-slate-600">
                      <span>Incoming Docs: <strong className="font-mono text-slate-900">{inboundCount}</strong></span>
                      <span>Outgoing Docs: <strong className="font-mono text-slate-900">{outboundCount}</strong></span>
                    </div>

                    <div className="space-y-1.5">
                      {wh.storageLocations.map((loc) => {
                        const locKg = whBatches
                          .filter((b) => b.storageLocationId === loc.id)
                          .reduce((s, b) => s + b.qtyKg, 0);
                        return (
                          <div key={loc.id} className="flex items-center justify-between text-[11px] py-1">
                            <div>
                              <span className="font-mono font-medium text-[#156134]">{loc.code}</span>
                              <span className="ml-1.5 text-slate-800">{loc.name}</span>
                            </div>
                            <span className="font-mono text-slate-700">{formatNumber(locKg)} KG</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>
        </div>
      )}

      {/* Goods Receipt Modal */}
      <Modal open={showGrModal} title="Post Goods Receipt (GR)" onClose={() => setShowGrModal(false)}>
        <form onSubmit={submitGr} className="space-y-3">
          <FormField label="Approved / QC-Passed Order" required>
            <select className={inputClass} value={grPoId} onChange={(e) => setGrPoId(e.target.value)} required>
              {grEligibleOrders.map((po) => {
                const mat = data.materials.find((m) => m.id === po.materialId);
                return (
                  <option key={po.id} value={po.id}>
                    {po.docNumber} — {mat?.name} ({po.qty} {po.uom})
                  </option>
                );
              })}
            </select>
          </FormField>
          <FormField label="Receiving Notes">
            <input className={inputClass} value={grNotes} onChange={(e) => setGrNotes(e.target.value)} placeholder="Weighbridge slip / bay notes" />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowGrModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy || !grPoId}>Post GR & Update GL</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Goods Issue Modal */}
      <Modal open={showGiModal} title="Post Goods Issue (GI)" onClose={() => setShowGiModal(false)}>
        <form onSubmit={submitGi} className="space-y-3">
          <FormField label="Source Inventory Batch" required>
            <select className={inputClass} value={giBatchId} onChange={(e) => setGiBatchId(e.target.value)}>
              {availableBatches.map((b) => {
                const mat = data.materials.find((m) => m.id === b.materialId);
                return (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber} — {mat?.name} ({b.qtyKg} KG avail)
                  </option>
                );
              })}
            </select>
          </FormField>
          <FormField label="Issue Quantity (KG)" required>
            <input type="number" step="1" className={inputClass} value={giQtyKg} onChange={(e) => setGiQtyKg(Number(e.target.value))} required />
          </FormField>
          <FormField label="Reason / Cost Center">
            <input className={inputClass} value={giNotes} onChange={(e) => setGiNotes(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowGiModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Post Goods Issue</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Stock Transfer Modal */}
      <Modal open={showTransferModal} title="Inter-Warehouse Stock Transfer" onClose={() => setShowTransferModal(false)}>
        <form onSubmit={submitTransfer} className="space-y-3">
          <FormField label="Source Batch" required>
            <select className={inputClass} value={trBatchId} onChange={(e) => setTrBatchId(e.target.value)}>
              {availableBatches.map((b) => {
                const mat = data.materials.find((m) => m.id === b.materialId);
                const wh = data.warehouses.find((w) => w.id === b.warehouseId);
                return (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber} ({wh?.code}) — {mat?.name} ({b.qtyKg} KG)
                  </option>
                );
              })}
            </select>
          </FormField>
          <FormField label="Destination Warehouse" required>
            <select
              className={inputClass}
              value={trWhId}
              onChange={(e) => {
                const wh = data.warehouses.find((w) => w.id === e.target.value);
                setTrWhId(e.target.value);
                setTrLocId(wh?.storageLocations[0]?.id ?? '');
              }}
            >
              {data.warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.warehouseName}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Destination Storage Location" required>
            <select className={inputClass} value={trLocId} onChange={(e) => setTrLocId(e.target.value)}>
              {(trTargetWh?.storageLocations ?? []).map((l) => (
                <option key={l.id} value={l.id}>{l.code} — {l.name}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Transfer Quantity (KG)" required>
            <input type="number" step="1" className={inputClass} value={trQtyKg} onChange={(e) => setTrQtyKg(Number(e.target.value))} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowTransferModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Post Stock Transfer</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Warehouse Modal */}
      <Modal open={showWhModal} title="Add Plant & Warehouse" onClose={() => setShowWhModal(false)}>
        <form onSubmit={submitWh} className="space-y-3">
          <FormField label="Plant Name" required>
            <input className={inputClass} value={whForm.plantName} onChange={(e) => setWhForm({ ...whForm, plantName: e.target.value })} required />
          </FormField>
          <FormField label="Warehouse Name" required>
            <input className={inputClass} value={whForm.warehouseName} onChange={(e) => setWhForm({ ...whForm, warehouseName: e.target.value })} required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="City" required>
              <input className={inputClass} value={whForm.city} onChange={(e) => setWhForm({ ...whForm, city: e.target.value })} required />
            </FormField>
            <FormField label="State" required>
              <input className={inputClass} value={whForm.state} onChange={(e) => setWhForm({ ...whForm, state: e.target.value })} required />
            </FormField>
          </div>
          <FormField label="Total Capacity (MT)" required>
            <input type="number" className={inputClass} value={whForm.capacityMt} onChange={(e) => setWhForm({ ...whForm, capacityMt: Number(e.target.value) })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowWhModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Save Warehouse</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Storage Location Modal */}
      <Modal open={Boolean(showLocModal)} title="Add Storage Location / Bin" onClose={() => setShowLocModal(null)}>
        <form onSubmit={submitLoc} className="space-y-3">
          <FormField label="Location Name" required>
            <input className={inputClass} value={locForm.name} onChange={(e) => setLocForm({ ...locForm, name: e.target.value })} required />
          </FormField>
          <FormField label="Zone Type" required>
            <select className={inputClass} value={locForm.zoneType} onChange={(e) => setLocForm({ ...locForm, zoneType: e.target.value as typeof locForm.zoneType })}>
              <option value="Ambient Silo">Ambient Silo</option>
              <option value="Cold Storage">Cold Storage</option>
              <option value="Dry Bagged">Dry Bagged</option>
              <option value="Finished Dispatch">Finished Dispatch</option>
              <option value="Quarantine">Quarantine</option>
            </select>
          </FormField>
          <FormField label="Capacity (MT)" required>
            <input type="number" className={inputClass} value={locForm.capacityMt} onChange={(e) => setLocForm({ ...locForm, capacityMt: Number(e.target.value) })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowLocModal(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Add Location</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

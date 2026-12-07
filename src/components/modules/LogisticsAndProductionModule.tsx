import React, { useState } from 'react';
import { Plus, Truck, Factory, Play, CheckCircle } from 'lucide-react';
import type { ErpSnapshot } from '../../lib/api.ts';
import { apiRequest, formatInr, formatNumber } from '../../lib/api.ts';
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

export function LogisticsAndProductionModule({
  data,
  initialTab = 'shipments',
  onRefresh,
  onNotify,
}: {
  data: ErpSnapshot;
  initialTab?: 'shipments' | 'fleet' | 'production' | 'boms';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [showShipmentModal, setShowShipmentModal] = useState(false);
  const [showTransporterModal, setShowTransporterModal] = useState(false);
  const [showVehicleModal, setShowVehicleModal] = useState<string | null>(null);
  const [showProdModal, setShowProdModal] = useState(false);

  const [shpForm, setShpForm] = useState({
    shipmentType: 'OUTBOUND_SALES' as 'INBOUND_PROCUREMENT' | 'OUTBOUND_SALES' | 'INTER_WAREHOUSE',
    referenceDocNumber: data.salesOrders[0]?.docNumber ?? data.purchaseOrders[0]?.docNumber ?? '',
    transporterId: data.transporters[0]?.id ?? '',
    vehicleId: data.transporters[0]?.vehicles[0]?.id ?? '',
    origin: data.warehouses[0]?.warehouseName ?? '',
    destination: data.customers[0]?.name ?? '',
    distanceKm: 120,
    weightMt: 5,
    loadingChargesInr: 2000,
    etaDate: '2026-12-06',
  });

  const [trnForm, setTrnForm] = useState({
    name: '',
    gstin: '',
    contactPerson: '',
    phone: '',
    ratePerKmInr: 55,
  });

  const [vehForm, setVehForm] = useState({
    registrationNumber: '',
    vehicleType: '10-Wheeler Truck' as 'Tractor-Trailer' | '10-Wheeler Truck' | '14-Wheeler Bulk' | 'Reefer Van',
    capacityMt: 18,
    driverName: '',
    driverPhone: '',
  });

  const [prodForm, setProdForm] = useState({
    bomId: data.boms[0]?.id ?? '',
    warehouseId: data.warehouses[0]?.id ?? '',
    storageLocationId: data.warehouses[0]?.storageLocations[0]?.id ?? '',
    plannedOutputKg: 3500,
  });

  const [busy, setBusy] = useState(false);

  const selectedTrn = data.transporters.find((t) => t.id === shpForm.transporterId);
  const estFreight =
    (Number(shpForm.distanceKm) || 0) * (selectedTrn?.ratePerKmInr ?? 50) +
    (Number(shpForm.loadingChargesInr) || 0);

  async function submitShipment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/shipments', {
        method: 'POST',
        body: JSON.stringify({
          ...shpForm,
          distanceKm: Number(shpForm.distanceKm),
          weightMt: Number(shpForm.weightMt),
          loadingChargesInr: Number(shpForm.loadingChargesInr),
        }),
      });
      setShowShipmentModal(false);
      onNotify('Shipment planned with automatic freight calculation.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to plan shipment', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function updateShipStatus(id: string, status: 'Planned' | 'In Transit' | 'Delivered') {
    setBusy(true);
    try {
      await apiRequest(`/api/shipments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onNotify(`Shipment updated to ${status}${status === 'Delivered' ? ' & freight posted to GL.' : '.'}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update shipment', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitTransporter(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/transporters', {
        method: 'POST',
        body: JSON.stringify({ ...trnForm, ratePerKmInr: Number(trnForm.ratePerKmInr) }),
      });
      setShowTransporterModal(false);
      onNotify('Transporter registered.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to register transporter', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (!showVehicleModal) return;
    setBusy(true);
    try {
      await apiRequest(`/api/transporters/${showVehicleModal}/vehicles`, {
        method: 'POST',
        body: JSON.stringify({ ...vehForm, capacityMt: Number(vehForm.capacityMt) }),
      });
      setShowVehicleModal(null);
      onNotify('Vehicle added to fleet.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add vehicle', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitProdOrder(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/production-orders', {
        method: 'POST',
        body: JSON.stringify({ ...prodForm, plannedOutputKg: Number(prodForm.plannedOutputKg) }),
      });
      setShowProdModal(false);
      onNotify('Production Order created.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create production order', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function issueMaterials(prodId: string) {
    setBusy(true);
    try {
      await apiRequest(`/api/production-orders/${prodId}/issue-materials`, { method: 'POST' });
      onNotify('Raw materials consumed from Warehouse Inventory & posted to WIP GL.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Material issue failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function completeProd(prodId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ batch: { batchNumber: string } }>(
        `/api/production-orders/${prodId}/complete`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      onNotify(`Production completed! Finished goods batch ${res.batch.batchNumber} added to inventory.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Completion failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  const prodWh = data.warehouses.find((w) => w.id === prodForm.warehouseId);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Logistics & Production Milling"
        subtitle="Manage Transporters, Fleet Vehicles, Freight Shipments, Bill of Materials (BOM), and Production Orders"
        action={
          <div className="flex items-center gap-2">
            <SecondaryButton onClick={() => setShowShipmentModal(true)}>
              <Truck className="w-3.5 h-3.5" />
              <span>Plan Shipment</span>
            </SecondaryButton>
            <PrimaryButton onClick={() => setShowProdModal(true)}>
              <Factory className="w-3.5 h-3.5" />
              <span>New Production Order</span>
            </PrimaryButton>
          </div>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'shipments', label: 'Shipments & Freight', count: data.shipments.length },
          { id: 'fleet', label: 'Transporters & Fleet', count: data.transporters.length },
          { id: 'production', label: 'Production Orders', count: data.productionOrders.length },
          { id: 'boms', label: 'Bill of Materials (BOM)', count: data.boms.length },
        ]}
      />

      {tab === 'shipments' && (
        <Panel title="Shipment & Freight Tracking" subtitle="Inbound procurement & outbound customer dispatch with automated freight calculation">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Shipment No</th>
                  <th className="py-2 pr-3 font-medium">Ref Doc</th>
                  <th className="py-2 pr-3 font-medium">Route</th>
                  <th className="py-2 pr-3 font-medium">Transporter / Vehicle</th>
                  <th className="py-2 pr-3 font-medium text-right">Dist / Weight</th>
                  <th className="py-2 pr-3 font-medium text-right">Freight (INR)</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.shipments.map((s) => {
                  const trn = data.transporters.find((t) => t.id === s.transporterId);
                  const veh = trn?.vehicles.find((v) => v.id === s.vehicleId);
                  return (
                    <tr key={s.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{s.docNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">{s.referenceDocNumber}</td>
                      <td className="py-2.5 pr-3 text-slate-800">
                        <div>{s.origin}</div>
                        <div className="text-[11px] text-slate-500">→ {s.destination}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        <div>{trn?.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{veh?.registrationNumber}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">
                        {s.distanceKm} km · {s.weightMt} MT
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(s.totalFreightInr)}</td>
                      <td className="py-2.5 pr-3"><StatusIndicator status={s.status} /></td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {s.status === 'Planned' && (
                          <SecondaryButton onClick={() => updateShipStatus(s.id, 'In Transit')} disabled={busy}>
                            Dispatch
                          </SecondaryButton>
                        )}
                        {s.status === 'In Transit' && (
                          <PrimaryButton onClick={() => updateShipStatus(s.id, 'Delivered')} disabled={busy}>
                            Mark Delivered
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

      {tab === 'fleet' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <PrimaryButton onClick={() => setShowTransporterModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Register Transporter</span>
            </PrimaryButton>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.transporters.map((t) => (
              <Panel
                key={t.id}
                title={`${t.name} (${t.code})`}
                subtitle={`GSTIN: ${t.gstin} · Rate: ₹${t.ratePerKmInr}/km · ${t.contactPerson} (${t.phone})`}
                action={
                  <SecondaryButton onClick={() => setShowVehicleModal(t.id)}>
                    <Plus className="w-3 h-3" />
                    <span>Add Vehicle</span>
                  </SecondaryButton>
                }
              >
                <div className="divide-y divide-[#EDF1ED] text-xs">
                  {t.vehicles.map((v) => (
                    <div key={v.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-mono font-semibold text-slate-900">{v.registrationNumber}</div>
                        <div className="text-[11px] text-slate-500">
                          {v.vehicleType} ({v.capacityMt} MT) · Driver: {v.driverName} ({v.driverPhone})
                        </div>
                      </div>
                      <StatusIndicator status={v.status} />
                    </div>
                  ))}
                </div>
              </Panel>
            ))}
          </div>
        </div>
      )}

      {tab === 'production' && (
        <Panel
          title="Production Orders (Milling & Processing)"
          subtitle="Issue Raw Materials from Warehouse Stock (creates GI + WIP Journal) and Complete to receive Finished Goods Batch"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Order No</th>
                  <th className="py-2 pr-3 font-medium">Finished Product</th>
                  <th className="py-2 pr-3 font-medium">Plant / Warehouse</th>
                  <th className="py-2 pr-3 font-medium text-right">Planned (KG)</th>
                  <th className="py-2 pr-3 font-medium text-right">Total Cost (INR)</th>
                  <th className="py-2 pr-3 font-medium">Finished Batch</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.productionOrders.map((p) => {
                  const mat = data.materials.find((m) => m.id === p.finishedMaterialId);
                  const wh = data.warehouses.find((w) => w.id === p.warehouseId);
                  return (
                    <tr key={p.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{p.docNumber}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{mat?.name}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{wh?.warehouseName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatNumber(p.plannedOutputKg)} KG</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(p.totalCostInr)}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{p.batchNumber || '-'}</td>
                      <td className="py-2.5 pr-3"><StatusIndicator status={p.status} /></td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {p.status === 'Planned' && (
                          <SecondaryButton onClick={() => issueMaterials(p.id)} disabled={busy}>
                            <Play className="w-3 h-3" />
                            <span>Issue Raw Materials</span>
                          </SecondaryButton>
                        )}
                        {p.status === 'Materials Issued' && (
                          <PrimaryButton onClick={() => completeProd(p.id)} disabled={busy}>
                            <CheckCircle className="w-3 h-3" />
                            <span>Complete & Receive FG</span>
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

      {tab === 'boms' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {data.boms.map((bom) => {
            const fg = data.materials.find((m) => m.id === bom.finishedMaterialId);
            return (
              <Panel
                key={bom.id}
                title={`${bom.code} — ${fg?.name}`}
                subtitle={`Standard Output: ${bom.outputQtyKg} KG · Milling Loss: ${bom.processingLossPercent}% · Conversion: ₹${bom.conversionCostPerOutputKgInr}/KG`}
              >
                <div className="space-y-2 text-xs">
                  <div className="font-semibold text-slate-700">Raw Material & Packaging Inputs</div>
                  {bom.components.map((c) => {
                    const comp = data.materials.find((m) => m.id === c.materialId);
                    return (
                      <div key={c.materialId} className="flex items-center justify-between py-1.5 border-b border-[#EDF1ED] last:border-0">
                        <span className="text-slate-800">{comp?.name}</span>
                        <span className="font-mono font-semibold text-slate-900">{formatNumber(c.qtyKg)} KG</span>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Plan Shipment Modal */}
      <Modal open={showShipmentModal} title="Plan Freight Shipment" onClose={() => setShowShipmentModal(false)} wide>
        <form onSubmit={submitShipment} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Shipment Type" required>
              <select className={inputClass} value={shpForm.shipmentType} onChange={(e) => setShpForm({ ...shpForm, shipmentType: e.target.value as typeof shpForm.shipmentType })}>
                <option value="OUTBOUND_SALES">Outbound Sales Delivery</option>
                <option value="INBOUND_PROCUREMENT">Inbound Crop Procurement</option>
                <option value="INTER_WAREHOUSE">Inter-Warehouse Transfer</option>
              </select>
            </FormField>
            <FormField label="Reference Document No" required>
              <input className={inputClass} value={shpForm.referenceDocNumber} onChange={(e) => setShpForm({ ...shpForm, referenceDocNumber: e.target.value })} required />
            </FormField>
            <FormField label="Transporter" required>
              <select
                className={inputClass}
                value={shpForm.transporterId}
                onChange={(e) => {
                  const tr = data.transporters.find((t) => t.id === e.target.value);
                  setShpForm({ ...shpForm, transporterId: e.target.value, vehicleId: tr?.vehicles[0]?.id ?? '' });
                }}
              >
                {data.transporters.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} (₹{t.ratePerKmInr}/km)</option>
                ))}
              </select>
            </FormField>
            <FormField label="Vehicle" required>
              <select className={inputClass} value={shpForm.vehicleId} onChange={(e) => setShpForm({ ...shpForm, vehicleId: e.target.value })}>
                {(selectedTrn?.vehicles ?? []).map((v) => (
                  <option key={v.id} value={v.id}>{v.registrationNumber} — {v.vehicleType}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Origin" required>
              <input className={inputClass} value={shpForm.origin} onChange={(e) => setShpForm({ ...shpForm, origin: e.target.value })} required />
            </FormField>
            <FormField label="Destination" required>
              <input className={inputClass} value={shpForm.destination} onChange={(e) => setShpForm({ ...shpForm, destination: e.target.value })} required />
            </FormField>
            <FormField label="Distance (KM)" required>
              <input type="number" className={inputClass} value={shpForm.distanceKm} onChange={(e) => setShpForm({ ...shpForm, distanceKm: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Cargo Weight (MT)" required>
              <input type="number" step="0.1" className={inputClass} value={shpForm.weightMt} onChange={(e) => setShpForm({ ...shpForm, weightMt: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Loading / Toll Charges (INR)">
              <input type="number" className={inputClass} value={shpForm.loadingChargesInr} onChange={(e) => setShpForm({ ...shpForm, loadingChargesInr: Number(e.target.value) })} />
            </FormField>
            <FormField label="ETA Date">
              <input type="date" className={inputClass} value={shpForm.etaDate} onChange={(e) => setShpForm({ ...shpForm, etaDate: e.target.value })} />
            </FormField>
          </div>
          <div className="p-3 bg-[#F0F7F2] border border-[#C6DFCD] rounded-md text-xs flex justify-between items-center">
            <span className="text-[#156134] font-medium">Calculated Total Freight</span>
            <span className="font-mono font-semibold text-slate-900">{formatInr(estFreight)}</span>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowShipmentModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Create Shipment</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Register Transporter Modal */}
      <Modal open={showTransporterModal} title="Register Transporter" onClose={() => setShowTransporterModal(false)}>
        <form onSubmit={submitTransporter} className="space-y-3">
          <FormField label="Transporter Name" required>
            <input className={inputClass} value={trnForm.name} onChange={(e) => setTrnForm({ ...trnForm, name: e.target.value })} required />
          </FormField>
          <FormField label="GSTIN" required>
            <input className={inputClass} value={trnForm.gstin} onChange={(e) => setTrnForm({ ...trnForm, gstin: e.target.value })} required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Contact Person" required>
              <input className={inputClass} value={trnForm.contactPerson} onChange={(e) => setTrnForm({ ...trnForm, contactPerson: e.target.value })} required />
            </FormField>
            <FormField label="Phone" required>
              <input className={inputClass} value={trnForm.phone} onChange={(e) => setTrnForm({ ...trnForm, phone: e.target.value })} required />
            </FormField>
          </div>
          <FormField label="Standard Freight Rate / KM (INR)" required>
            <input type="number" className={inputClass} value={trnForm.ratePerKmInr} onChange={(e) => setTrnForm({ ...trnForm, ratePerKmInr: Number(e.target.value) })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowTransporterModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Save Transporter</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Vehicle Modal */}
      <Modal open={Boolean(showVehicleModal)} title="Add Fleet Vehicle" onClose={() => setShowVehicleModal(null)}>
        <form onSubmit={submitVehicle} className="space-y-3">
          <FormField label="Registration Number" required>
            <input className={inputClass} value={vehForm.registrationNumber} onChange={(e) => setVehForm({ ...vehForm, registrationNumber: e.target.value })} placeholder="HR-05-XX-1234" required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Vehicle Type" required>
              <select className={inputClass} value={vehForm.vehicleType} onChange={(e) => setVehForm({ ...vehForm, vehicleType: e.target.value as typeof vehForm.vehicleType })}>
                <option value="Tractor-Trailer">Tractor-Trailer</option>
                <option value="10-Wheeler Truck">10-Wheeler Truck</option>
                <option value="14-Wheeler Bulk">14-Wheeler Bulk</option>
                <option value="Reefer Van">Reefer Van</option>
              </select>
            </FormField>
            <FormField label="Capacity (MT)" required>
              <input type="number" className={inputClass} value={vehForm.capacityMt} onChange={(e) => setVehForm({ ...vehForm, capacityMt: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Driver Name" required>
              <input className={inputClass} value={vehForm.driverName} onChange={(e) => setVehForm({ ...vehForm, driverName: e.target.value })} required />
            </FormField>
            <FormField label="Driver Phone" required>
              <input className={inputClass} value={vehForm.driverPhone} onChange={(e) => setVehForm({ ...vehForm, driverPhone: e.target.value })} required />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowVehicleModal(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Save Vehicle</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* New Production Order Modal */}
      <Modal open={showProdModal} title="Plan Production Order" onClose={() => setShowProdModal(false)}>
        <form onSubmit={submitProdOrder} className="space-y-3">
          <FormField label="Bill of Materials (BOM)" required>
            <select className={inputClass} value={prodForm.bomId} onChange={(e) => setProdForm({ ...prodForm, bomId: e.target.value })}>
              {data.boms.map((b) => {
                const fg = data.materials.find((m) => m.id === b.finishedMaterialId);
                return <option key={b.id} value={b.id}>{b.code} — {fg?.name}</option>;
              })}
            </select>
          </FormField>
          <FormField label="Plant & Warehouse" required>
            <select
              className={inputClass}
              value={prodForm.warehouseId}
              onChange={(e) => {
                const wh = data.warehouses.find((w) => w.id === e.target.value);
                setProdForm({ ...prodForm, warehouseId: e.target.value, storageLocationId: wh?.storageLocations[0]?.id ?? '' });
              }}
            >
              {data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.warehouseName}</option>)}
            </select>
          </FormField>
          <FormField label="Finished Goods Location" required>
            <select className={inputClass} value={prodForm.storageLocationId} onChange={(e) => setProdForm({ ...prodForm, storageLocationId: e.target.value })}>
              {(prodWh?.storageLocations ?? []).map((l) => <option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}
            </select>
          </FormField>
          <FormField label="Planned Output Quantity (KG)" required>
            <input type="number" step="50" className={inputClass} value={prodForm.plannedOutputKg} onChange={(e) => setProdForm({ ...prodForm, plannedOutputKg: Number(e.target.value) })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowProdModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Create Production Order</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

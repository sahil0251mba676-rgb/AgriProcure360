import React, { useState } from 'react';
import { Plus, Search, Building2, UserPlus } from 'lucide-react';
import type { ErpSnapshot } from '../../lib/api.ts';
import { apiRequest, formatInr, formatNumber, formatWeightSummary } from '../../lib/api.ts';
import type { UOM } from '../../shared/types.ts';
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

export function MasterDataAndFarmersModule({
  data,
  initialTab = 'farmers',
  onRefresh,
  onNotify,
}: {
  data: ErpSnapshot;
  initialTab?: 'farmers' | 'vendors' | 'customers' | 'materials' | 'crops' | 'warehouses';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [search, setSearch] = useState('');
  const [selectedFarmerId, setSelectedFarmerId] = useState<string | null>(data.farmers[0]?.id ?? null);

  // Modals
  const [showFarmerModal, setShowFarmerModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);

  // Forms
  const [farmerForm, setFarmerForm] = useState({
    name: '',
    phone: '',
    village: '',
    district: '',
    state: 'Punjab',
    landAcres: 12,
    primaryCrops: 'Pusa 1121 Basmati Paddy',
    kisanId: '',
    bankName: 'State Bank of India',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
  });

  const [vendorForm, setVendorForm] = useState({
    name: '',
    category: 'Packaging' as 'Agri Inputs' | 'Packaging' | 'Logistics' | 'Commodity Trader' | 'Machinery',
    gstin: '',
    state: 'Haryana',
    contactPerson: '',
    phone: '',
    email: '',
    paymentTermsDays: 30,
    bankDetails: '',
  });

  const [customerForm, setCustomerForm] = useState({
    name: '',
    segment: 'Flour & Rice Mill' as 'Flour & Rice Mill' | 'Retail Chain' | 'Food Processor' | 'Exporter' | 'Wholesaler',
    gstin: '',
    state: 'Haryana',
    contactPerson: '',
    phone: '',
    email: '',
    creditLimitInr: 2000000,
    paymentTermsDays: 21,
  });

  const [cropForm, setCropForm] = useState({
    name: '',
    variety: '',
    season: 'Kharif' as 'Kharif' | 'Rabi' | 'Zaid' | 'Perennial',
    hsnCode: '1006',
    gstRatePercent: 0,
    baseUom: 'QUINTAL' as UOM,
    mspPerQuintalInr: 2500,
    gradeARatePerQuintalInr: 3800,
    gradeBRatePerQuintalInr: 3500,
    gradeCRatePerQuintalInr: 3200,
    shelfLifeDays: 365,
  });

  const [materialForm, setMaterialForm] = useState({
    name: '',
    type: 'RAW_CROP' as 'RAW_CROP' | 'PACKAGING' | 'FINISHED_GOOD',
    cropId: data.crops[0]?.id ?? '',
    hsnCode: '1006',
    gstRatePercent: 0,
    baseUom: 'QUINTAL' as UOM,
    standardPricePerKgInr: 40,
    minStockKg: 5000,
    shelfLifeDays: 365,
  });

  const [submitting, setSubmitting] = useState(false);

  async function submitFarmer(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/farmers', {
        method: 'POST',
        body: JSON.stringify({
          ...farmerForm,
          landAcres: Number(farmerForm.landAcres),
          primaryCrops: farmerForm.primaryCrops.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      setShowFarmerModal(false);
      onNotify('Farmer registered in Master Data.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to register farmer', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitVendor(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/vendors', {
        method: 'POST',
        body: JSON.stringify({ ...vendorForm, paymentTermsDays: Number(vendorForm.paymentTermsDays) }),
      });
      setShowVendorModal(false);
      onNotify('Vendor created in Master Data.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create vendor', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCustomer(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/customers', {
        method: 'POST',
        body: JSON.stringify({
          ...customerForm,
          creditLimitInr: Number(customerForm.creditLimitInr),
          paymentTermsDays: Number(customerForm.paymentTermsDays),
        }),
      });
      setShowCustomerModal(false);
      onNotify('Customer created in Master Data.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create customer', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCrop(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/crops', {
        method: 'POST',
        body: JSON.stringify({
          ...cropForm,
          gstRatePercent: Number(cropForm.gstRatePercent),
          mspPerQuintalInr: Number(cropForm.mspPerQuintalInr),
          gradeARatePerQuintalInr: Number(cropForm.gradeARatePerQuintalInr),
          gradeBRatePerQuintalInr: Number(cropForm.gradeBRatePerQuintalInr),
          gradeCRatePerQuintalInr: Number(cropForm.gradeCRatePerQuintalInr),
          shelfLifeDays: Number(cropForm.shelfLifeDays),
        }),
      });
      setShowCropModal(false);
      onNotify('Crop Master record added.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create crop', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitMaterial(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/materials', {
        method: 'POST',
        body: JSON.stringify({
          ...materialForm,
          cropId: materialForm.cropId || undefined,
          gstRatePercent: Number(materialForm.gstRatePercent),
          standardPricePerKgInr: Number(materialForm.standardPricePerKgInr),
          minStockKg: Number(materialForm.minStockKg),
          shelfLifeDays: Number(materialForm.shelfLifeDays),
        }),
      });
      setShowMaterialModal(false);
      onNotify('Material Master record added.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create material', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const q = search.toLowerCase().trim();
  const filteredFarmers = data.farmers.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      f.district.toLowerCase().includes(q) ||
      f.code.toLowerCase().includes(q)
  );
  const selectedFarmer = data.farmers.find((f) => f.id === selectedFarmerId) ?? filteredFarmers[0];
  const farmerOrders = selectedFarmer
    ? data.purchaseOrders.filter((p) => p.farmerId === selectedFarmer.id)
    : [];
  const farmerPayments = selectedFarmer
    ? data.payments.filter((p) => p.partyId === selectedFarmer.id && p.paymentType === 'FARMER_PAYMENT')
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Master Data & Farmer Registry"
        subtitle="Centralized Farmer, Vendor, Customer, Material, Crop, and Plant/Warehouse master records"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search records..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#CDD6CD] rounded-md focus:outline-none focus:border-[#156134]"
              />
            </div>
            {tab === 'farmers' && (
              <PrimaryButton onClick={() => setShowFarmerModal(true)}>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register Farmer</span>
              </PrimaryButton>
            )}
            {tab === 'vendors' && (
              <PrimaryButton onClick={() => setShowVendorModal(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Vendor</span>
              </PrimaryButton>
            )}
            {tab === 'customers' && (
              <PrimaryButton onClick={() => setShowCustomerModal(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Customer</span>
              </PrimaryButton>
            )}
            {tab === 'crops' && (
              <PrimaryButton onClick={() => setShowCropModal(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Crop</span>
              </PrimaryButton>
            )}
            {tab === 'materials' && (
              <PrimaryButton onClick={() => setShowMaterialModal(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Material</span>
              </PrimaryButton>
            )}
          </div>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'farmers', label: 'Farmer Master & History', count: data.farmers.length },
          { id: 'vendors', label: 'Vendor Master', count: data.vendors.length },
          { id: 'customers', label: 'Customer Master', count: data.customers.length },
          { id: 'materials', label: 'Material Master', count: data.materials.length },
          { id: 'crops', label: 'Crop Master', count: data.crops.length },
          { id: 'warehouses', label: 'Plant & Warehouse Master', count: data.warehouses.length },
        ]}
      />

      {tab === 'farmers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Panel title="Registered Farmers" subtitle="Click a farmer to inspect farm, bank, and procurement history" className="lg:col-span-7">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">Code</th>
                    <th className="py-2 pr-3 font-medium">Farmer Name</th>
                    <th className="py-2 pr-3 font-medium">Location</th>
                    <th className="py-2 pr-3 font-medium text-right">Acres</th>
                    <th className="py-2 pr-3 font-medium">Primary Crops</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1ED]">
                  {filteredFarmers.map((f) => {
                    const isSel = selectedFarmer?.id === f.id;
                    return (
                      <tr
                        key={f.id}
                        onClick={() => setSelectedFarmerId(f.id)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? 'bg-[#F0F7F2]' : 'hover:bg-[#FAFBF9]'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{f.code}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">
                          <div>{f.name}</div>
                          <div className="text-[11px] text-slate-500">{f.phone}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {f.village}, {f.district}, {f.state}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono">{formatNumber(f.landAcres, 1)}</td>
                        <td className="py-2.5 pr-3 text-slate-600 max-w-[180px] truncate">
                          {f.primaryCrops.join(', ')}
                        </td>
                        <td className="py-2.5">
                          <StatusIndicator status={f.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel
            title={selectedFarmer ? `${selectedFarmer.name} (${selectedFarmer.code})` : 'Farmer Profile'}
            subtitle={selectedFarmer ? `Kisan ID: ${selectedFarmer.kisanId}` : 'Select a farmer'}
            className="lg:col-span-5"
          >
            {selectedFarmer ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#EDF1ED]">
                  <div>
                    <div className="text-slate-500">Bank & Branch</div>
                    <div className="font-medium text-slate-900 mt-0.5">{selectedFarmer.bankName}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">A/C & IFSC</div>
                    <div className="font-mono text-slate-900 mt-0.5">
                      {selectedFarmer.accountNumber} · {selectedFarmer.ifscCode}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">UPI Handle</div>
                    <div className="font-mono text-slate-700 mt-0.5">{selectedFarmer.upiId || '-'}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Farm Size</div>
                    <div className="font-mono text-slate-900 mt-0.5">{selectedFarmer.landAcres} Acres</div>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-800 mb-2">
                    Procurement History ({farmerOrders.length} orders)
                  </div>
                  {farmerOrders.length === 0 ? (
                    <p className="text-slate-500">No procurement orders placed yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {farmerOrders.map((po) => {
                        const mat = data.materials.find((m) => m.id === po.materialId);
                        return (
                          <div key={po.id} className="p-2.5 bg-[#FAFBF9] border border-[#EDF1ED] rounded-md flex items-center justify-between gap-2">
                            <div>
                              <div className="font-mono font-semibold text-slate-900">
                                {po.docNumber} · {po.date}
                              </div>
                              <div className="text-slate-600">
                                {mat?.name} ({po.qty} {po.uom})
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono font-semibold text-slate-900">
                                {formatInr(po.totalAmountInr)}
                              </div>
                              <StatusIndicator status={po.status} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-semibold text-slate-800 mb-2">
                    Settlements Paid ({farmerPayments.length})
                  </div>
                  {farmerPayments.length === 0 ? (
                    <p className="text-slate-500">No farmer settlements recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {farmerPayments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-[#EDF1ED]">
                          <span className="font-mono text-slate-800">
                            {p.docNumber} · {p.mode} ({p.utrReference})
                          </span>
                          <span className="font-mono font-semibold text-[#156134]">
                            {formatInr(p.amountInr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select a farmer to inspect details.</p>
            )}
          </Panel>
        </div>
      )}

      {tab === 'vendors' && (
        <Panel title="Approved Vendor Master" subtitle="Input, packaging, logistics, and commodity trading vendors">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Vendor Name</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">GSTIN & State</th>
                  <th className="py-2 pr-3 font-medium">Contact</th>
                  <th className="py-2 pr-3 font-medium text-right">Terms</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.vendors
                  .filter((v) => v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q))
                  .map((v) => (
                    <tr key={v.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{v.code}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        <div>{v.name}</div>
                        <div className="text-[11px] text-slate-500">{v.bankDetails}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{v.category}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">
                        {v.gstin} · {v.state}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {v.contactPerson} · {v.phone}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">{v.paymentTermsDays}d</td>
                      <td className="py-2.5">
                        <StatusIndicator status={v.status} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'customers' && (
        <Panel title="Customer Master" subtitle="B2B buyers, millers, retail chains, and export accounts">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Customer Name</th>
                  <th className="py-2 pr-3 font-medium">Segment</th>
                  <th className="py-2 pr-3 font-medium">GSTIN & State</th>
                  <th className="py-2 pr-3 font-medium text-right">Credit Limit</th>
                  <th className="py-2 pr-3 font-medium text-right">Terms</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.customers
                  .filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
                  .map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{c.code}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        <div>{c.name}</div>
                        <div className="text-[11px] text-slate-500">{c.contactPerson} · {c.email}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{c.segment}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">
                        {c.gstin} · {c.state}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatInr(c.creditLimitInr)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{c.paymentTermsDays}d</td>
                      <td className="py-2.5">
                        <StatusIndicator status={c.status} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'materials' && (
        <Panel title="Material Master" subtitle="Raw crops, packaging inputs, and finished milled products with live stock balances">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Material Description</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium font-mono">HSN / GST</th>
                  <th className="py-2 pr-3 font-medium text-right">Std Rate/KG</th>
                  <th className="py-2 pr-3 font-medium text-right">On-Hand Stock</th>
                  <th className="py-2 font-medium text-right">Safety Min</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.materials
                  .filter((m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q))
                  .map((m) => {
                    const stockKg = data.batches
                      .filter((b) => b.materialId === m.id && b.status === 'Available')
                      .reduce((s, b) => s + b.qtyKg, 0);
                    const isLow = stockKg < m.minStockKg;
                    return (
                      <tr key={m.id} className="hover:bg-[#FAFBF9]">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{m.code}</td>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{m.name}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{m.type.replace('_', ' ')}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-700">
                          {m.hsnCode} · {m.gstRatePercent}%
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono">₹{formatNumber(m.standardPricePerKgInr, 2)}</td>
                        <td className={`py-2.5 pr-3 text-right font-mono font-semibold ${isLow ? 'text-red-700' : 'text-slate-900'}`}>
                          {formatWeightSummary(stockKg)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-slate-500">
                          {formatNumber(m.minStockKg)} KG
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'crops' && (
        <Panel title="Crop Master & Grade Benchmarks" subtitle="Indian MSP reference & Grade A/B/C procurement rates per Quintal (100 KG)">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Crop & Variety</th>
                  <th className="py-2 pr-3 font-medium">Season</th>
                  <th className="py-2 pr-3 font-medium">HSN / GST</th>
                  <th className="py-2 pr-3 font-medium text-right">MSP / Qtl</th>
                  <th className="py-2 pr-3 font-medium text-right">Grade A / Qtl</th>
                  <th className="py-2 pr-3 font-medium text-right">Grade B / Qtl</th>
                  <th className="py-2 font-medium text-right">Grade C / Qtl</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.crops.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{c.code}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="text-[11px] text-slate-500">{c.variety} · Shelf {c.shelfLifeDays}d</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{c.season}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600">{c.hsnCode} · {c.gstRatePercent}%</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-600">{formatInr(c.mspPerQuintalInr)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#156134]">{formatInr(c.gradeARatePerQuintalInr)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-800">{formatInr(c.gradeBRatePerQuintalInr)}</td>
                    <td className="py-2.5 text-right font-mono text-slate-600">{formatInr(c.gradeCRatePerQuintalInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === 'warehouses' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {data.warehouses.map((wh) => {
            const storedKg = data.batches
              .filter((b) => b.warehouseId === wh.id && b.status === 'Available')
              .reduce((s, b) => s + b.qtyKg, 0);
            return (
              <Panel
                key={wh.id}
                title={wh.warehouseName}
                subtitle={`${wh.code} · ${wh.plantName} (${wh.city}, ${wh.state})`}
              >
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-[#EDF1ED]">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#156134]" />
                      <span>Stored / Capacity</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatNumber(storedKg / 1000, 1)} / {formatNumber(wh.capacityMt)} MT
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600">Storage Locations</div>
                    {wh.storageLocations.map((loc) => (
                      <div key={loc.id} className="flex items-center justify-between py-1 text-[11px] border-b border-[#EDF1ED]/60 last:border-0">
                        <div>
                          <span className="font-mono text-[#156134] font-medium">{loc.code}</span>
                          <span className="text-slate-800 ml-1.5">{loc.name}</span>
                        </div>
                        <span className="text-slate-500">{loc.zoneType}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Register Farmer Modal */}
      <Modal open={showFarmerModal} title="Register New Farmer" onClose={() => setShowFarmerModal(false)} wide>
        <form onSubmit={submitFarmer} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Farmer Full Name" required>
              <input className={inputClass} value={farmerForm.name} onChange={(e) => setFarmerForm({ ...farmerForm, name: e.target.value })} required />
            </FormField>
            <FormField label="Mobile Number" required>
              <input className={inputClass} value={farmerForm.phone} onChange={(e) => setFarmerForm({ ...farmerForm, phone: e.target.value })} placeholder="+91 98..." required />
            </FormField>
            <FormField label="Village" required>
              <input className={inputClass} value={farmerForm.village} onChange={(e) => setFarmerForm({ ...farmerForm, village: e.target.value })} required />
            </FormField>
            <FormField label="District" required>
              <input className={inputClass} value={farmerForm.district} onChange={(e) => setFarmerForm({ ...farmerForm, district: e.target.value })} required />
            </FormField>
            <FormField label="State" required>
              <input className={inputClass} value={farmerForm.state} onChange={(e) => setFarmerForm({ ...farmerForm, state: e.target.value })} required />
            </FormField>
            <FormField label="Land Area (Acres)" required>
              <input type="number" step="0.5" className={inputClass} value={farmerForm.landAcres} onChange={(e) => setFarmerForm({ ...farmerForm, landAcres: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Primary Crops (comma separated)" required>
              <input className={inputClass} value={farmerForm.primaryCrops} onChange={(e) => setFarmerForm({ ...farmerForm, primaryCrops: e.target.value })} required />
            </FormField>
            <FormField label="Kisan / PM-KISAN ID" required>
              <input className={inputClass} value={farmerForm.kisanId} onChange={(e) => setFarmerForm({ ...farmerForm, kisanId: e.target.value })} placeholder="PB-LUD-..." required />
            </FormField>
            <FormField label="Bank Name" required>
              <input className={inputClass} value={farmerForm.bankName} onChange={(e) => setFarmerForm({ ...farmerForm, bankName: e.target.value })} required />
            </FormField>
            <FormField label="Account Number" required>
              <input className={inputClass} value={farmerForm.accountNumber} onChange={(e) => setFarmerForm({ ...farmerForm, accountNumber: e.target.value })} required />
            </FormField>
            <FormField label="IFSC Code" required>
              <input className={inputClass} value={farmerForm.ifscCode} onChange={(e) => setFarmerForm({ ...farmerForm, ifscCode: e.target.value })} required />
            </FormField>
            <FormField label="UPI ID (Optional)">
              <input className={inputClass} value={farmerForm.upiId} onChange={(e) => setFarmerForm({ ...farmerForm, upiId: e.target.value })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowFarmerModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Farmer'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Vendor Modal */}
      <Modal open={showVendorModal} title="Create Vendor Master" onClose={() => setShowVendorModal(false)} wide>
        <form onSubmit={submitVendor} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Vendor Legal Name" required>
              <input className={inputClass} value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} required />
            </FormField>
            <FormField label="Category" required>
              <select className={inputClass} value={vendorForm.category} onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value as typeof vendorForm.category })}>
                <option value="Packaging">Packaging</option>
                <option value="Agri Inputs">Agri Inputs</option>
                <option value="Commodity Trader">Commodity Trader</option>
                <option value="Logistics">Logistics</option>
                <option value="Machinery">Machinery</option>
              </select>
            </FormField>
            <FormField label="GSTIN" required>
              <input className={inputClass} value={vendorForm.gstin} onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value })} required />
            </FormField>
            <FormField label="State" required>
              <input className={inputClass} value={vendorForm.state} onChange={(e) => setVendorForm({ ...vendorForm, state: e.target.value })} required />
            </FormField>
            <FormField label="Contact Person" required>
              <input className={inputClass} value={vendorForm.contactPerson} onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })} required />
            </FormField>
            <FormField label="Phone" required>
              <input className={inputClass} value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} required />
            </FormField>
            <FormField label="Email">
              <input type="email" className={inputClass} value={vendorForm.email} onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })} />
            </FormField>
            <FormField label="Payment Terms (Days)">
              <input type="number" className={inputClass} value={vendorForm.paymentTermsDays} onChange={(e) => setVendorForm({ ...vendorForm, paymentTermsDays: Number(e.target.value) })} />
            </FormField>
          </div>
          <FormField label="Bank Details">
            <input className={inputClass} value={vendorForm.bankDetails} onChange={(e) => setVendorForm({ ...vendorForm, bankDetails: e.target.value })} placeholder="Bank · A/C · IFSC" />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowVendorModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>Save Vendor</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Customer Modal */}
      <Modal open={showCustomerModal} title="Create Customer Master" onClose={() => setShowCustomerModal(false)} wide>
        <form onSubmit={submitCustomer} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Customer Name" required>
              <input className={inputClass} value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} required />
            </FormField>
            <FormField label="Segment" required>
              <select className={inputClass} value={customerForm.segment} onChange={(e) => setCustomerForm({ ...customerForm, segment: e.target.value as typeof customerForm.segment })}>
                <option value="Flour & Rice Mill">Flour & Rice Mill</option>
                <option value="Retail Chain">Retail Chain</option>
                <option value="Food Processor">Food Processor</option>
                <option value="Exporter">Exporter</option>
                <option value="Wholesaler">Wholesaler</option>
              </select>
            </FormField>
            <FormField label="GSTIN" required>
              <input className={inputClass} value={customerForm.gstin} onChange={(e) => setCustomerForm({ ...customerForm, gstin: e.target.value })} required />
            </FormField>
            <FormField label="State" required>
              <input className={inputClass} value={customerForm.state} onChange={(e) => setCustomerForm({ ...customerForm, state: e.target.value })} required />
            </FormField>
            <FormField label="Contact Person" required>
              <input className={inputClass} value={customerForm.contactPerson} onChange={(e) => setCustomerForm({ ...customerForm, contactPerson: e.target.value })} required />
            </FormField>
            <FormField label="Phone" required>
              <input className={inputClass} value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} required />
            </FormField>
            <FormField label="Credit Limit (INR)">
              <input type="number" className={inputClass} value={customerForm.creditLimitInr} onChange={(e) => setCustomerForm({ ...customerForm, creditLimitInr: Number(e.target.value) })} />
            </FormField>
            <FormField label="Payment Terms (Days)">
              <input type="number" className={inputClass} value={customerForm.paymentTermsDays} onChange={(e) => setCustomerForm({ ...customerForm, paymentTermsDays: Number(e.target.value) })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowCustomerModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>Save Customer</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Crop Modal */}
      <Modal open={showCropModal} title="Add Crop Master" onClose={() => setShowCropModal(false)} wide>
        <form onSubmit={submitCrop} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Crop Name" required>
              <input className={inputClass} value={cropForm.name} onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })} required />
            </FormField>
            <FormField label="Variety" required>
              <input className={inputClass} value={cropForm.variety} onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })} required />
            </FormField>
            <FormField label="Season">
              <select className={inputClass} value={cropForm.season} onChange={(e) => setCropForm({ ...cropForm, season: e.target.value as typeof cropForm.season })}>
                <option value="Kharif">Kharif</option>
                <option value="Rabi">Rabi</option>
                <option value="Zaid">Zaid</option>
                <option value="Perennial">Perennial</option>
              </select>
            </FormField>
            <FormField label="HSN Code">
              <input className={inputClass} value={cropForm.hsnCode} onChange={(e) => setCropForm({ ...cropForm, hsnCode: e.target.value })} />
            </FormField>
            <FormField label="MSP / Quintal (INR)">
              <input type="number" className={inputClass} value={cropForm.mspPerQuintalInr} onChange={(e) => setCropForm({ ...cropForm, mspPerQuintalInr: Number(e.target.value) })} />
            </FormField>
            <FormField label="Grade A Rate / Qtl (INR)">
              <input type="number" className={inputClass} value={cropForm.gradeARatePerQuintalInr} onChange={(e) => setCropForm({ ...cropForm, gradeARatePerQuintalInr: Number(e.target.value) })} />
            </FormField>
            <FormField label="Grade B Rate / Qtl (INR)">
              <input type="number" className={inputClass} value={cropForm.gradeBRatePerQuintalInr} onChange={(e) => setCropForm({ ...cropForm, gradeBRatePerQuintalInr: Number(e.target.value) })} />
            </FormField>
            <FormField label="Grade C Rate / Qtl (INR)">
              <input type="number" className={inputClass} value={cropForm.gradeCRatePerQuintalInr} onChange={(e) => setCropForm({ ...cropForm, gradeCRatePerQuintalInr: Number(e.target.value) })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowCropModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>Save Crop</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Add Material Modal */}
      <Modal open={showMaterialModal} title="Add Material Master" onClose={() => setShowMaterialModal(false)} wide>
        <form onSubmit={submitMaterial} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Material Name" required>
              <input className={inputClass} value={materialForm.name} onChange={(e) => setMaterialForm({ ...materialForm, name: e.target.value })} required />
            </FormField>
            <FormField label="Material Type">
              <select className={inputClass} value={materialForm.type} onChange={(e) => setMaterialForm({ ...materialForm, type: e.target.value as typeof materialForm.type })}>
                <option value="RAW_CROP">Raw Crop</option>
                <option value="PACKAGING">Packaging</option>
                <option value="FINISHED_GOOD">Finished Good</option>
              </select>
            </FormField>
            <FormField label="HSN Code">
              <input className={inputClass} value={materialForm.hsnCode} onChange={(e) => setMaterialForm({ ...materialForm, hsnCode: e.target.value })} />
            </FormField>
            <FormField label="GST %">
              <input type="number" className={inputClass} value={materialForm.gstRatePercent} onChange={(e) => setMaterialForm({ ...materialForm, gstRatePercent: Number(e.target.value) })} />
            </FormField>
            <FormField label="Standard Rate per KG (INR)">
              <input type="number" step="0.5" className={inputClass} value={materialForm.standardPricePerKgInr} onChange={(e) => setMaterialForm({ ...materialForm, standardPricePerKgInr: Number(e.target.value) })} />
            </FormField>
            <FormField label="Minimum Safety Stock (KG)">
              <input type="number" className={inputClass} value={materialForm.minStockKg} onChange={(e) => setMaterialForm({ ...materialForm, minStockKg: Number(e.target.value) })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowMaterialModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>Save Material</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

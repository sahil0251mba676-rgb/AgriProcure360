import React, { useState } from 'react';
import { Plus, Truck, FileText, IndianRupee, RotateCcw, ArrowRight } from 'lucide-react';
import type { ErpSnapshot } from '../../lib/api.ts';
import { apiRequest, formatInr, formatInrExact, formatNumber } from '../../lib/api.ts';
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

export function SalesAndFinanceModule({
  data,
  initialTab = 'sales',
  onRefresh,
  onNotify,
}: {
  data: ErpSnapshot;
  initialTab?: 'sales' | 'quotations' | 'invoices' | 'payables' | 'ledger' | 'gst_pnl';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [showSqModal, setShowSqModal] = useState(false);
  const [showSoModal, setShowSoModal] = useState(false);
  const [showPayInvModal, setShowPayInvModal] = useState<string | null>(null);
  const [showFarmerPayModal, setShowFarmerPayModal] = useState<string | null>(null);
  const [showJeModal, setShowJeModal] = useState(false);

  const [sqForm, setSqForm] = useState({
    customerId: data.customers[0]?.id ?? '',
    materialId: data.materials.find((m) => m.type === 'FINISHED_GOOD')?.id ?? data.materials[0]?.id ?? '',
    warehouseId: data.warehouses[0]?.id ?? '',
    qty: 20,
    uom: 'QUINTAL' as UOM,
    unitPricePerKgInr: 89,
  });

  const [soForm, setSoForm] = useState({
    customerId: data.customers[0]?.id ?? '',
    materialId: data.materials.find((m) => m.type === 'FINISHED_GOOD')?.id ?? data.materials[0]?.id ?? '',
    warehouseId: data.warehouses[0]?.id ?? '',
    qty: 15,
    uom: 'QUINTAL' as UOM,
    unitPricePerKgInr: 89,
    deliveryDate: '2026-12-06',
  });

  const [payForm, setPayForm] = useState({
    amountInr: 0,
    mode: 'NEFT' as 'NEFT' | 'RTGS' | 'UPI' | 'IMPS' | 'Cheque',
    utrReference: '',
  });

  const [jeForm, setJeForm] = useState({
    narration: '',
    debitCode: '5100',
    creditCode: '1000',
    amountInr: 15000,
  });

  const [busy, setBusy] = useState(false);

  async function submitSq(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/sales-quotations', {
        method: 'POST',
        body: JSON.stringify({
          ...sqForm,
          qty: Number(sqForm.qty),
          unitPricePerKgInr: Number(sqForm.unitPricePerKgInr),
        }),
      });
      setShowSqModal(false);
      onNotify('Sales Quotation created.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create quotation', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function convertSqToSo(quotationId: string) {
    setBusy(true);
    try {
      const so = await apiRequest<{ docNumber: string }>('/api/sales-orders', {
        method: 'POST',
        body: JSON.stringify({ quotationId }),
      });
      onNotify(`Converted quotation to Sales Order ${so.docNumber}.`);
      setTab('sales');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Conversion failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitSo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/sales-orders', {
        method: 'POST',
        body: JSON.stringify({
          ...soForm,
          qty: Number(soForm.qty),
          unitPricePerKgInr: Number(soForm.unitPricePerKgInr),
        }),
      });
      setShowSoModal(false);
      onNotify('Sales Order confirmed.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create Sales Order', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function deliverSo(soId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ materialDoc: { docNumber: string } }>(`/api/sales-orders/${soId}/deliver`, {
        method: 'POST',
      });
      onNotify(`Product Delivery ${res.materialDoc.docNumber} posted and stock deducted.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delivery failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function invoiceSo(soId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ invoice: { docNumber: string } }>(`/api/sales-orders/${soId}/invoice`, {
        method: 'POST',
      });
      onNotify(`Sales Invoice ${res.invoice.docNumber} posted to AR & GL.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invoicing failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function verifyVendorInvoice(poId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ invoice: { docNumber: string } }>('/api/finance/vendor-invoices', {
        method: 'POST',
        body: JSON.stringify({ poId }),
      });
      onNotify(`3-Way Verified Vendor Invoice ${res.invoice.docNumber} posted to AP.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Vendor invoice verification failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  function openInvoicePayModal(invId: string) {
    const inv = data.invoices.find((i) => i.id === invId);
    if (!inv) return;
    setPayForm({
      amountInr: Number((inv.totalAmountInr - inv.paidAmountInr).toFixed(2)),
      mode: 'NEFT',
      utrReference: '',
    });
    setShowPayInvModal(invId);
  }

  async function submitInvoicePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!showPayInvModal) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ payment: { docNumber: string } }>('/api/finance/invoice-payments', {
        method: 'POST',
        body: JSON.stringify({
          invoiceId: showPayInvModal,
          amountInr: Number(payForm.amountInr),
          mode: payForm.mode,
          utrReference: payForm.utrReference,
        }),
      });
      setShowPayInvModal(null);
      onNotify(`Payment ${res.payment.docNumber} posted to Bank & Ledger.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Payment failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitFarmerPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!showFarmerPayModal) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ payment: { docNumber: string } }>('/api/finance/farmer-payments', {
        method: 'POST',
        body: JSON.stringify({
          poId: showFarmerPayModal,
          mode: payForm.mode,
          utrReference: payForm.utrReference,
        }),
      });
      setShowFarmerPayModal(null);
      onNotify(`Farmer Settlement ${res.payment.docNumber} posted.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Farmer payment failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitManualJe(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ docNumber: string }>('/api/finance/journal-entries', {
        method: 'POST',
        body: JSON.stringify({
          narration: jeForm.narration,
          lines: [
            { accountCode: jeForm.debitCode, debitInr: Number(jeForm.amountInr), creditInr: 0 },
            { accountCode: jeForm.creditCode, debitInr: 0, creditInr: Number(jeForm.amountInr) },
          ],
        }),
      });
      setShowJeModal(false);
      onNotify(`Journal Entry ${res.docNumber} posted.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Journal posting failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function reverseJe(jeId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ docNumber: string }>(`/api/finance/journal-entries/${jeId}/reverse`, {
        method: 'POST',
      });
      onNotify(`Posted Reversal Journal ${res.docNumber}.`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reversal failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  // Compute GL Balances dynamically
  const glBalances = data.glAccounts.map((acct) => {
    let debit = 0;
    let credit = 0;
    for (const je of data.journalEntries) {
      for (const line of je.lines) {
        if (line.accountCode === acct.code) {
          debit += line.debitInr;
          credit += line.creditInr;
        }
      }
    }
    const net = acct.category === 'Asset' || acct.category === 'Expense' ? debit - credit : credit - debit;
    return { ...acct, debit, credit, net };
  });

  const revenueTotal = glBalances.filter((g) => g.category === 'Revenue').reduce((s, g) => s + g.net, 0);
  const cogsTotal = glBalances.find((g) => g.code === '5000')?.net ?? 0;
  const otherExpTotal = glBalances.filter((g) => g.category === 'Expense' && g.code !== '5000').reduce((s, g) => s + g.net, 0);
  const netProfit = revenueTotal - cogsTotal - otherExpTotal;

  const outputGst = data.invoices
    .filter((i) => i.invoiceType === 'SALES_INVOICE' && !i.isReversed)
    .reduce((s, i) => s + i.gstTotalInr, 0);
  const inputGst = data.invoices
    .filter((i) => i.invoiceType === 'VENDOR_INVOICE' && !i.isReversed)
    .reduce((s, i) => s + i.gstTotalInr, 0);

  const receivedVendorPos = data.purchaseOrders.filter((p) => p.poType === 'VENDOR_PO' && p.status === 'Received');
  const unpaidFarmerPos = data.purchaseOrders.filter((p) => p.poType === 'CROP_PROCUREMENT' && p.status === 'Received');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales, GST Invoicing & Finance Accounting"
        subtitle="Manage Sales Quotations, Orders, Deliveries, 3-Way Vendor Invoices, Farmer/Vendor/Customer Settlements, GST, and General Ledger"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton onClick={() => setShowSqModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>New Quotation</span>
            </SecondaryButton>
            <SecondaryButton onClick={() => setShowJeModal(true)}>
              <FileText className="w-3.5 h-3.5" />
              <span>Manual Journal</span>
            </SecondaryButton>
            <PrimaryButton onClick={() => setShowSoModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>New Sales Order</span>
            </PrimaryButton>
          </div>
        }
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'sales', label: 'Sales Orders & Delivery', count: data.salesOrders.length },
          { id: 'quotations', label: 'Sales Quotations', count: data.salesQuotations.length },
          { id: 'invoices', label: 'Invoices & AR/AP', count: data.invoices.length },
          { id: 'payables', label: 'Farmer & Vendor Payables', count: unpaidFarmerPos.length + receivedVendorPos.length },
          { id: 'ledger', label: 'General Ledger & Journals', count: data.journalEntries.length },
          { id: 'gst_pnl', label: 'GST & Profit/Loss' },
        ]}
      />

      {tab === 'sales' && (
        <Panel title="Sales Orders, Dispatch & GST Invoicing" subtitle="Deliver stock (auto Goods Issue) and post CGST+SGST / IGST Sales Invoices">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Order No</th>
                  <th className="py-2 pr-3 font-medium">Customer</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty</th>
                  <th className="py-2 pr-3 font-medium text-right">GST</th>
                  <th className="py-2 pr-3 font-medium text-right">Total (INR)</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.salesOrders.map((so) => {
                  const cus = data.customers.find((c) => c.id === so.customerId);
                  const mat = data.materials.find((m) => m.id === so.materialId);
                  return (
                    <tr key={so.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{so.docNumber}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{cus?.name}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{mat?.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{so.qty} {so.uom}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-slate-600">
                        {so.isInterState ? `IGST ${formatInr(so.igstInr)}` : `C+S ${formatInr(so.cgstInr + so.sgstInr)}`}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(so.totalAmountInr)}</td>
                      <td className="py-2.5 pr-3"><StatusIndicator status={so.status} /></td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {so.status === 'Confirmed' && (
                          <SecondaryButton onClick={() => deliverSo(so.id)} disabled={busy}>
                            <Truck className="w-3 h-3" />
                            <span>Deliver Goods</span>
                          </SecondaryButton>
                        )}
                        {so.status === 'Delivered' && (
                          <PrimaryButton onClick={() => invoiceSo(so.id)} disabled={busy}>
                            <FileText className="w-3 h-3" />
                            <span>Post Sales Invoice</span>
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

      {tab === 'quotations' && (
        <Panel title="Sales Quotations" subtitle="Convert customer quotations directly into confirmed Sales Orders">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Quotation No</th>
                  <th className="py-2 pr-3 font-medium">Customer</th>
                  <th className="py-2 pr-3 font-medium">Material</th>
                  <th className="py-2 pr-3 font-medium text-right">Qty</th>
                  <th className="py-2 pr-3 font-medium text-right">Rate / KG</th>
                  <th className="py-2 pr-3 font-medium text-right">Total (incl. GST)</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.salesQuotations.map((sq) => {
                  const cus = data.customers.find((c) => c.id === sq.customerId);
                  const mat = data.materials.find((m) => m.id === sq.materialId);
                  return (
                    <tr key={sq.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{sq.docNumber}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{cus?.name}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{mat?.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{sq.qty} {sq.uom}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">₹{formatNumber(sq.unitPricePerKgInr, 2)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(sq.totalAmountInr)}</td>
                      <td className="py-2.5 pr-3"><StatusIndicator status={sq.status} /></td>
                      <td className="py-2.5 text-right">
                        {sq.status === 'Open' && (
                          <PrimaryButton onClick={() => convertSqToSo(sq.id)} disabled={busy}>
                            <span>Convert to Sales Order</span>
                            <ArrowRight className="w-3 h-3" />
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

      {tab === 'invoices' && (
        <Panel title="Accounts Receivable & Vendor Invoices" subtitle="Track Sales Invoices, Vendor Invoices, GST breakdown, and Bank Payments/Receipts">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Invoice No</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium">Party</th>
                  <th className="py-2 pr-3 font-medium text-right">Subtotal</th>
                  <th className="py-2 pr-3 font-medium text-right">GST</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 pr-3 font-medium text-right">Balance Due</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1ED]">
                {data.invoices.map((inv) => {
                  const due = Math.max(0, inv.totalAmountInr - inv.paidAmountInr);
                  return (
                    <tr key={inv.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{inv.docNumber}</td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {inv.invoiceType === 'SALES_INVOICE' ? 'AR Sales' : 'AP Vendor'}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{inv.partyName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{formatInr(inv.subtotalInr)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-slate-600">{formatInr(inv.gstTotalInr)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(inv.totalAmountInr)}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold text-amber-800">{formatInr(due)}</td>
                      <td className="py-2.5 pr-3"><StatusIndicator status={inv.status} /></td>
                      <td className="py-2.5 text-right">
                        {!inv.isReversed && inv.status !== 'Paid' && (
                          <PrimaryButton onClick={() => openInvoicePayModal(inv.id)} disabled={busy}>
                            <IndianRupee className="w-3 h-3" />
                            <span>{inv.invoiceType === 'SALES_INVOICE' ? 'Record Receipt' : 'Pay Vendor'}</span>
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

      {tab === 'payables' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel title="Farmer Procurement Payables (Received GR)" subtitle="Settle directly to farmer bank account / UPI">
            {unpaidFarmerPos.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">All received farmer crop orders are paid.</p>
            ) : (
              <div className="divide-y divide-[#EDF1ED] text-xs">
                {unpaidFarmerPos.map((po) => {
                  const f = data.farmers.find((x) => x.id === po.farmerId);
                  return (
                    <div key={po.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono font-semibold text-slate-900">{po.docNumber} · {f?.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {f?.bankName} · A/C {f?.accountNumber} · IFSC {f?.ifscCode}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold text-slate-900">{formatInr(po.totalAmountInr)}</span>
                        <PrimaryButton
                          onClick={() => {
                            setPayForm({ amountInr: po.totalAmountInr, mode: 'NEFT', utrReference: '' });
                            setShowFarmerPayModal(po.id);
                          }}
                        >
                          Pay Farmer
                        </PrimaryButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel title="Vendor POs Ready for 3-Way Invoice Verification" subtitle="Matches PO & Goods Receipt before posting AP Vendor Invoice">
            {receivedVendorPos.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No pending received vendor POs awaiting invoice verification.</p>
            ) : (
              <div className="divide-y divide-[#EDF1ED] text-xs">
                {receivedVendorPos.map((po) => {
                  const v = data.vendors.find((x) => x.id === po.vendorId);
                  return (
                    <div key={po.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono font-semibold text-slate-900">{po.docNumber} · {v?.name}</div>
                        <div className="text-[11px] text-slate-500">GST {po.gstPercent}% · Total {formatInr(po.totalAmountInr)}</div>
                      </div>
                      <PrimaryButton onClick={() => verifyVendorInvoice(po.id)} disabled={busy}>
                        Verify & Post Invoice
                      </PrimaryButton>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel title="Posted Payments & Receipts Register" subtitle="Completed NEFT / RTGS / UPI / Cheque settlements" className="lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">Payment Doc</th>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Type</th>
                    <th className="py-2 pr-3 font-medium">Party</th>
                    <th className="py-2 pr-3 font-medium">Ref Doc</th>
                    <th className="py-2 pr-3 font-medium">Mode / UTR</th>
                    <th className="py-2 pr-3 font-medium text-right">Amount</th>
                    <th className="py-2 font-medium">Journal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1ED]">
                  {data.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#156134]">{p.docNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{p.date}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{p.paymentType.replace('_', ' ')}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{p.partyName}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{p.referenceDocNumber}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{p.mode} · {p.utrReference}</td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">{formatInr(p.amountInr)}</td>
                      <td className="py-2.5 font-mono text-slate-600">{p.journalDocNumber}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="space-y-5">
          <Panel title="General Ledger Account Balances" subtitle="Live trial balance computed across all posted & reversed journal entries">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EDF1ED] text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">GL Code</th>
                    <th className="py-2 pr-3 font-medium">Account Name</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium text-right">Total Debit</th>
                    <th className="py-2 pr-3 font-medium text-right">Total Credit</th>
                    <th className="py-2 font-medium text-right">Net Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1ED]">
                  {glBalances.map((g) => (
                    <tr key={g.code} className="hover:bg-[#FAFBF9]">
                      <td className="py-2 pr-3 font-mono font-semibold text-[#156134]">{g.code}</td>
                      <td className="py-2 pr-3 font-medium text-slate-900">{g.name}</td>
                      <td className="py-2 pr-3 text-slate-600">{g.category}</td>
                      <td className="py-2 pr-3 text-right font-mono">{formatInrExact(g.debit)}</td>
                      <td className="py-2 pr-3 text-right font-mono">{formatInrExact(g.credit)}</td>
                      <td className="py-2 text-right font-mono font-semibold text-slate-900">{formatInrExact(g.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Double-Entry Journal Entries" subtitle="Balanced automated & manual journals (reversible via Reversal Documents)">
            <div className="space-y-3">
              {data.journalEntries.map((je) => (
                <div key={je.id} className={`p-3.5 border border-[#DDE3DD] rounded-lg text-xs ${je.isReversed ? 'opacity-65 bg-slate-50' : 'bg-white'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EDF1ED]">
                    <div>
                      <span className="font-mono font-semibold text-[#156134]">{je.docNumber}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="font-mono text-slate-600">{je.date}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="font-medium text-slate-900">{je.narration}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-600">Ref: {je.referenceDocNumber}</span>
                      {je.isReversed ? (
                        <span className="font-mono text-[11px] text-red-700">Reversed by {je.reversedByDocNumber}</span>
                      ) : !je.reversesDocNumber ? (
                        <SecondaryButton onClick={() => reverseJe(je.id)} disabled={busy}>
                          <RotateCcw className="w-3 h-3" />
                          <span>Reverse</span>
                        </SecondaryButton>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    {je.lines.map((l, idx) => (
                      <div key={idx} className="grid grid-cols-12 text-[11px]">
                        <span className="col-span-2 font-mono text-slate-500">{l.accountCode}</span>
                        <span className="col-span-6 text-slate-800">{l.accountName}</span>
                        <span className="col-span-2 text-right font-mono">{l.debitInr > 0 ? formatInrExact(l.debitInr) : '-'}</span>
                        <span className="col-span-2 text-right font-mono">{l.creditInr > 0 ? formatInrExact(l.creditInr) : '-'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'gst_pnl' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Panel title="GST Compliance Summary (India)" subtitle="Output GST collected on Sales vs Input GST credit on Vendor Purchases">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                <span className="text-slate-600">Output GST Liability (Sales Invoices)</span>
                <span className="font-mono font-semibold text-slate-900">{formatInrExact(outputGst)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                <span className="text-slate-600">Eligible Input Tax Credit (Vendor Invoices)</span>
                <span className="font-mono font-semibold text-[#156134]">- {formatInrExact(inputGst)}</span>
              </div>
              <div className="flex justify-between py-2.5 bg-[#F0F7F2] px-3 rounded-md font-semibold">
                <span className="text-slate-900">Net GST Position ({outputGst >= inputGst ? 'Payable' : 'ITC Carry Forward'})</span>
                <span className="font-mono text-slate-900">{formatInrExact(Math.abs(outputGst - inputGst))}</span>
              </div>
            </div>
          </Panel>

          <Panel title="Profit & Loss Statement (Income Statement)" subtitle="Computed live from General Ledger Revenue, COGS, and Operating Expense accounts">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                <span className="text-slate-700 font-medium">Agricultural Sales Revenue (4000)</span>
                <span className="font-mono font-semibold text-slate-900">{formatInrExact(revenueTotal)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                <span className="text-slate-600">Less: Cost of Goods Sold (5000)</span>
                <span className="font-mono text-red-700">({formatInrExact(cogsTotal)})</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                <span className="text-slate-600">Gross Margin</span>
                <span className="font-mono font-semibold text-slate-900">{formatInrExact(revenueTotal - cogsTotal)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#EDF1ED]">
                <span className="text-slate-600">Processing & Freight Expenses (5100, 5200)</span>
                <span className="font-mono text-slate-800">{formatInrExact(otherExpTotal)}</span>
              </div>
              <div className="flex justify-between py-2.5 bg-[#F0F7F2] px-3 rounded-md font-semibold">
                <span className="text-slate-900">Net Profit / (Loss)</span>
                <span className={`font-mono ${netProfit >= 0 ? 'text-[#156134]' : 'text-red-700'}`}>
                  {formatInrExact(netProfit)}
                </span>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* New Sales Quotation Modal */}
      <Modal open={showSqModal} title="Create Sales Quotation" onClose={() => setShowSqModal(false)}>
        <form onSubmit={submitSq} className="space-y-3">
          <FormField label="Customer" required>
            <select className={inputClass} value={sqForm.customerId} onChange={(e) => setSqForm({ ...sqForm, customerId: e.target.value })}>
              {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.state})</option>)}
            </select>
          </FormField>
          <FormField label="Material" required>
            <select
              className={inputClass}
              value={sqForm.materialId}
              onChange={(e) => {
                const mat = data.materials.find((m) => m.id === e.target.value);
                setSqForm({ ...sqForm, materialId: e.target.value, unitPricePerKgInr: mat?.standardPricePerKgInr ?? sqForm.unitPricePerKgInr });
              }}
            >
              {data.materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </FormField>
          <FormField label="Dispatch Warehouse" required>
            <select className={inputClass} value={sqForm.warehouseId} onChange={(e) => setSqForm({ ...sqForm, warehouseId: e.target.value })}>
              {data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.warehouseName}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Qty" required>
              <input type="number" step="0.5" className={inputClass} value={sqForm.qty} onChange={(e) => setSqForm({ ...sqForm, qty: Number(e.target.value) })} required />
            </FormField>
            <FormField label="UOM" required>
              <select className={inputClass} value={sqForm.uom} onChange={(e) => setSqForm({ ...sqForm, uom: e.target.value as UOM })}>
                <option value="KG">KG</option>
                <option value="QUINTAL">Quintal</option>
                <option value="MT">MT</option>
              </select>
            </FormField>
            <FormField label="Rate/KG (INR)" required>
              <input type="number" step="0.5" className={inputClass} value={sqForm.unitPricePerKgInr} onChange={(e) => setSqForm({ ...sqForm, unitPricePerKgInr: Number(e.target.value) })} required />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowSqModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Create Quotation</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* New Sales Order Modal */}
      <Modal open={showSoModal} title="Create Sales Order" onClose={() => setShowSoModal(false)}>
        <form onSubmit={submitSo} className="space-y-3">
          <FormField label="Customer" required>
            <select className={inputClass} value={soForm.customerId} onChange={(e) => setSoForm({ ...soForm, customerId: e.target.value })}>
              {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.state})</option>)}
            </select>
          </FormField>
          <FormField label="Product / Material" required>
            <select
              className={inputClass}
              value={soForm.materialId}
              onChange={(e) => {
                const mat = data.materials.find((m) => m.id === e.target.value);
                setSoForm({ ...soForm, materialId: e.target.value, unitPricePerKgInr: mat?.standardPricePerKgInr ?? soForm.unitPricePerKgInr });
              }}
            >
              {data.materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </FormField>
          <FormField label="Dispatch Warehouse" required>
            <select className={inputClass} value={soForm.warehouseId} onChange={(e) => setSoForm({ ...soForm, warehouseId: e.target.value })}>
              {data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.warehouseName} ({w.state})</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Qty" required>
              <input type="number" step="0.5" className={inputClass} value={soForm.qty} onChange={(e) => setSoForm({ ...soForm, qty: Number(e.target.value) })} required />
            </FormField>
            <FormField label="UOM" required>
              <select className={inputClass} value={soForm.uom} onChange={(e) => setSoForm({ ...soForm, uom: e.target.value as UOM })}>
                <option value="KG">KG</option>
                <option value="QUINTAL">Quintal</option>
                <option value="MT">MT</option>
              </select>
            </FormField>
            <FormField label="Rate/KG (INR)" required>
              <input type="number" step="0.5" className={inputClass} value={soForm.unitPricePerKgInr} onChange={(e) => setSoForm({ ...soForm, unitPricePerKgInr: Number(e.target.value) })} required />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowSoModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Confirm Sales Order</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Invoice Payment / Receipt Modal */}
      <Modal open={Boolean(showPayInvModal)} title="Record Invoice Payment / Receipt" onClose={() => setShowPayInvModal(null)}>
        <form onSubmit={submitInvoicePayment} className="space-y-3">
          <FormField label="Amount (INR)" required>
            <input type="number" step="0.01" className={inputClass} value={payForm.amountInr} onChange={(e) => setPayForm({ ...payForm, amountInr: Number(e.target.value) })} required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Payment Mode" required>
              <select className={inputClass} value={payForm.mode} onChange={(e) => setPayForm({ ...payForm, mode: e.target.value as typeof payForm.mode })}>
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="UPI">UPI</option>
                <option value="IMPS">IMPS</option>
                <option value="Cheque">Cheque</option>
              </select>
            </FormField>
            <FormField label="UTR / Reference No">
              <input className={inputClass} value={payForm.utrReference} onChange={(e) => setPayForm({ ...payForm, utrReference: e.target.value })} placeholder="Auto-generated if blank" />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowPayInvModal(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Post Payment</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Farmer Payment Modal */}
      <Modal open={Boolean(showFarmerPayModal)} title="Post Farmer Settlement" onClose={() => setShowFarmerPayModal(null)}>
        <form onSubmit={submitFarmerPayment} className="space-y-3">
          <div className="p-3 bg-[#F0F7F2] rounded-md text-xs font-mono font-semibold text-[#156134]">
            Settlement Amount: {formatInrExact(payForm.amountInr)}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Payment Mode" required>
              <select className={inputClass} value={payForm.mode} onChange={(e) => setPayForm({ ...payForm, mode: e.target.value as typeof payForm.mode })}>
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="UPI">UPI</option>
                <option value="IMPS">IMPS</option>
              </select>
            </FormField>
            <FormField label="UTR Reference">
              <input className={inputClass} value={payForm.utrReference} onChange={(e) => setPayForm({ ...payForm, utrReference: e.target.value })} placeholder="Optional" />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowFarmerPayModal(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Confirm Farmer Payout</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Manual Journal Entry Modal */}
      <Modal open={showJeModal} title="Post Balanced Journal Entry" onClose={() => setShowJeModal(false)}>
        <form onSubmit={submitManualJe} className="space-y-3">
          <FormField label="Narration" required>
            <input className={inputClass} value={jeForm.narration} onChange={(e) => setJeForm({ ...jeForm, narration: e.target.value })} placeholder="Adjustment or accrual entry description" required />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Debit Account" required>
              <select className={inputClass} value={jeForm.debitCode} onChange={(e) => setJeForm({ ...jeForm, debitCode: e.target.value })}>
                {data.glAccounts.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
              </select>
            </FormField>
            <FormField label="Credit Account" required>
              <select className={inputClass} value={jeForm.creditCode} onChange={(e) => setJeForm({ ...jeForm, creditCode: e.target.value })}>
                {data.glAccounts.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
              </select>
            </FormField>
          </div>
          <FormField label="Amount (INR)" required>
            <input type="number" step="0.01" className={inputClass} value={jeForm.amountInr} onChange={(e) => setJeForm({ ...jeForm, amountInr: Number(e.target.value) })} required />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowJeModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={busy}>Post Journal</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import { useState } from 'react';
import {
  Printer,
  Vault,
  ArrowDownCircle,
  ArrowUpCircle,
  RotateCcw,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';
import { posApi } from '../lib/posApi';

export function ReceiptsView({ receipts }) {
  const [selected, setSelected] = useState(receipts[0] || null);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-xs lg:col-span-7">
        <h2 className="text-base font-bold text-slate-900">Issued Customer Receipts</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sky-100 text-slate-400">
                <th className="pb-2.5 font-semibold">Receipt #</th>
                <th className="pb-2.5 font-semibold">Customer</th>
                <th className="pb-2.5 font-semibold">Method</th>
                <th className="pb-2.5 font-semibold">Status</th>
                <th className="pb-2.5 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50">
              {receipts.map((r) => (
                <tr
                  key={r.receiptNumber}
                  onClick={() => setSelected(r)}
                  className={`cursor-pointer transition hover:bg-sky-50/70 ${
                    selected?.receiptNumber === r.receiptNumber ? 'bg-sky-50' : ''
                  }`}
                >
                  <td className="py-3 font-semibold text-sky-700">{r.receiptNumber}</td>
                  <td className="py-3 text-slate-700">{r.customerName}</td>
                  <td className="py-3 text-slate-600">{r.paymentMethod}</td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        r.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 text-right font-bold text-slate-900">
                    ${r.grandTotal.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div
        id="printable-receipt"
        className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs lg:col-span-5"
      >
        {selected ? (
          <div>
            <div className="flex items-center justify-between border-b border-sky-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase text-sky-600">Skyline POS Receipt</p>
                <h3 className="text-lg font-bold text-slate-900">{selected.receiptNumber}</h3>
                <p className="text-[11px] text-slate-400">
                  {new Date(selected.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-600"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>

            <div className="mt-4 space-y-2 border-b border-dashed border-sky-200 pb-4 text-xs">
              {selected.items.map((item) => (
                <div key={item.sku} className="flex justify-between">
                  <span className="text-slate-700">
                    {item.qty}x {item.name}
                    {item.returnedQty > 0 && (
                      <span className="ml-1.5 text-[10px] font-semibold text-amber-600">
                        ({item.returnedQty} returned)
                      </span>
                    )}
                  </span>
                  <span className="font-semibold text-slate-900">
                    ${item.lineSubtotal.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>${selected.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-600">
                <span>Discount ({selected.promoCode || selected.discountType})</span>
                <span>-${selected.discountAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Tax</span>
                <span>${selected.taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="text-sky-600">${selected.grandTotal.toFixed(2)}</span>
              </div>
              {selected.refundedTotal > 0 && (
                <div className="flex justify-between font-semibold text-amber-600">
                  <span>Refunded Total</span>
                  <span>-${selected.refundedTotal.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Select a receipt to inspect line items.</p>
        )}
      </div>
    </div>
  );
}

export function CashDrawerView({ cashData, onRefresh }) {
  const [type, setType] = useState('CASH_DROP');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [countedCash, setCountedCash] = useState('');

  const summary = cashData?.summary || {
    openingFloat: 0,
    cashSales: 0,
    cashDrops: 0,
    cashRefunds: 0,
    expectedDrawerCash: 0,
  };

  const variance =
    countedCash !== '' ? Number(countedCash) - Number(summary.expectedDrawerCash) : null;

  async function handleAddEvent(e) {
    e.preventDefault();
    if (!amount) return;
    await posApi.recordCashEvent({ type, amount: Number(amount), note: note || type });
    setAmount('');
    setNote('');
    await onRefresh();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-sky-100 bg-white p-6 shadow-xs lg:col-span-5">
        <div className="flex items-center gap-2 text-sky-700">
          <Vault className="h-5 w-5" />
          <h2 className="text-base font-bold text-slate-900">Register Drawer Movement</h2>
        </div>

        <form onSubmit={handleAddEvent} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600">Operation Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3 py-2"
            >
              <option value="OPEN_FLOAT">Opening Float Addition (+)</option>
              <option value="CASH_DROP">Safe Cash Drop (-)</option>
              <option value="PAY_OUT">Vendor Petty Cash Pay-Out (-)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600">Amount ($)</label>
            <input
              required
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="50.00"
              className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600">Audit Note</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mid-day safe drop envelope #2"
              className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-sky-500 py-2.5 font-bold text-white hover:bg-sky-600"
          >
            Record Drawer Entry
          </button>
        </form>

        <div className="border-t border-sky-100 pt-4">
          <h3 className="text-xs font-bold text-slate-800">Blind Drawer Count Check</h3>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              step="0.01"
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
              placeholder="Physical counted cash ($)"
              className="w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3 py-2 text-xs"
            />
          </div>
          {variance !== null && (
            <p
              className={`mt-2 text-xs font-bold ${
                Math.abs(variance) < 0.01 ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              Drawer Variance: {variance >= 0 ? `+$${variance.toFixed(2)}` : `-$${Math.abs(variance).toFixed(2)}`}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs lg:col-span-7">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Cash Drawer Audit Ledger</h2>
          <span className="rounded-xl bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700">
            Expected: ${summary.expectedDrawerCash.toFixed(2)}
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {(cashData?.events || []).map((ev) => {
            const isIn = ev.type === 'OPEN_FLOAT' || ev.type === 'CASH_SALE';
            return (
              <div
                key={ev.eventId}
                className="flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50/30 p-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  {isIn ? (
                    <ArrowDownCircle className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <ArrowUpCircle className="h-4 w-4 text-amber-600" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-800">{ev.note}</p>
                    <p className="text-[11px] text-slate-400">
                      {ev.type} • {new Date(ev.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
                <span className={`font-bold ${isIn ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {isIn ? '+' : '-'}${ev.amount.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ReturnsView({ receipts, returns, onRefresh }) {
  const [receiptNumber, setReceiptNumber] = useState(receipts[0]?.receiptNumber || '');
  const [reason, setReason] = useState('Customer changed mind');
  const [returnQuantities, setReturnQuantities] = useState({});
  const [statusMsg, setStatusMsg] = useState('');

  const targetReceipt = receipts.find((r) => r.receiptNumber === receiptNumber);

  async function handleProcessReturn(e) {
    e.preventDefault();
    if (!targetReceipt) return;
    const items = Object.entries(returnQuantities)
      .map(([sku, qty]) => ({ sku, qty: Number(qty) }))
      .filter((i) => i.qty > 0);
    if (items.length === 0) return;

    const res = await posApi.processReturn({
      receiptNumber: targetReceipt.receiptNumber,
      items,
      reason,
      refundMethod: targetReceipt.paymentMethod,
    });
    setStatusMsg(
      `Refund ${res.returnRecord.returnId} issued for $${res.returnRecord.totalRefund.toFixed(2)}`
    );
    setReturnQuantities({});
    await onRefresh();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleProcessReturn}
        className="space-y-4 rounded-2xl border border-sky-100 bg-white p-6 shadow-xs lg:col-span-6"
      >
        <div className="flex items-center gap-2 text-sky-700">
          <RotateCcw className="h-5 w-5" />
          <h2 className="text-base font-bold text-slate-900">Issue Receipt Return & Restock</h2>
        </div>

        <div className="text-xs">
          <label className="block font-semibold text-slate-600">Select Receipt Number</label>
          <select
            value={receiptNumber}
            onChange={(e) => {
              setReceiptNumber(e.target.value);
              setReturnQuantities({});
            }}
            className="mt-1 w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3 py-2"
          >
            {receipts.map((r) => (
              <option key={r.receiptNumber} value={r.receiptNumber}>
                {r.receiptNumber} — {r.customerName} (${r.grandTotal.toFixed(2)})
              </option>
            ))}
          </select>
        </div>

        {targetReceipt && (
          <div className="space-y-2 rounded-xl border border-sky-100 bg-sky-50/40 p-3.5 text-xs">
            <p className="font-semibold text-slate-700">Select Item Quantities to Return:</p>
            {targetReceipt.items.map((item) => {
              const remaining = item.qty - (item.returnedQty || 0);
              return (
                <div key={item.sku} className="flex items-center justify-between py-1">
                  <span>
                    {item.name} (Purchased: {item.qty}, Remaining: {remaining})
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={remaining}
                    disabled={remaining <= 0}
                    value={returnQuantities[item.sku] || ''}
                    onChange={(e) =>
                      setReturnQuantities({ ...returnQuantities, [item.sku]: e.target.value })
                    }
                    placeholder="0"
                    className="w-16 rounded-lg border border-sky-200 bg-white px-2 py-1 text-center"
                  />
                </div>
              );
            })}
          </div>
        )}

        <div className="text-xs">
          <label className="block font-semibold text-slate-600">Return Reason</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 w-full rounded-xl border border-sky-200 bg-white px-3 py-2"
          />
        </div>

        {statusMsg && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
            {statusMsg}
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-white hover:bg-sky-600"
        >
          Process Refund & Restock Inventory
        </button>
      </form>

      <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs lg:col-span-6">
        <h2 className="text-base font-bold text-slate-900">Completed Return Vouchers</h2>
        <div className="mt-4 space-y-2.5">
          {returns.length === 0 ? (
            <p className="text-xs text-slate-500">No returns processed today.</p>
          ) : (
            returns.map((ret) => (
              <div
                key={ret.returnId}
                className="flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50/30 p-3.5 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {ret.returnId} • Ref {ret.receiptNumber}
                  </p>
                  <p className="text-[11px] text-slate-500">{ret.reason}</p>
                </div>
                <span className="font-bold text-amber-600">-${ret.totalRefund.toFixed(2)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function DailyReportsView({ report }) {
  if (!report) return null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs lg:col-span-6">
        <div className="flex items-center gap-2 text-sky-700">
          <FileSpreadsheet className="h-5 w-5" />
          <h2 className="text-base font-bold text-slate-900">Daily Z-Report Financial Summary</h2>
        </div>

        <dl className="mt-4 divide-y divide-sky-50 text-xs">
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Gross Merchandise Sales</dt>
            <dd className="font-semibold text-slate-900">${report.grossSales.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Promotional & Manual Discounts</dt>
            <dd className="font-semibold text-emerald-600">-${report.totalDiscounts.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Returns & Customer Refunds</dt>
            <dd className="font-semibold text-amber-600">-${report.totalRefunds.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Net Sales (Excl. Tax)</dt>
            <dd className="font-bold text-sky-700">${report.netSales.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Sales Tax Collected (8%)</dt>
            <dd className="font-semibold text-slate-900">${report.totalTax.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between py-3 text-sm font-bold">
            <dt className="text-slate-900">Total Net Tender Collected</dt>
            <dd className="text-sky-600">${report.netCollectedWithTax.toFixed(2)}</dd>
          </div>
        </dl>
      </div>

      <div className="space-y-6 lg:col-span-6">
        <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Payment Tender Breakdown</h3>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
            {Object.entries(report.paymentBreakdown || {}).map(([method, total]) => (
              <div key={method} className="rounded-xl border border-sky-100 bg-sky-50/50 p-3">
                <p className="font-semibold text-slate-500">{method}</p>
                <p className="mt-1 text-base font-bold text-sky-700">${Number(total).toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-sky-100 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Top Selling SKUs Today</h3>
          <div className="mt-3 space-y-2 text-xs">
            {(report.topProducts || []).map((item) => (
              <div
                key={item.sku}
                className="flex items-center justify-between rounded-xl bg-sky-50/40 px-3 py-2"
              >
                <span className="font-medium text-slate-800">
                  {item.name} ({item.unitsSold} sold)
                </span>
                <span className="font-bold text-sky-700">${item.revenue.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

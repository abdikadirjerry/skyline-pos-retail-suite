'use client';

import { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Tag,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle2,
  Printer,
  PackagePlus,
} from 'lucide-react';
import { posApi } from '../lib/posApi';

export default function PosTerminalView({ products, onSaleCompleted, onProductAdded }) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [promoCode, setPromoCode] = useState('');
  const [discountType, setDiscountType] = useState('NONE');
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountTendered, setAmountTendered] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [latestReceipt, setLatestReceipt] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showNewProd, setShowNewProd] = useState(false);
  const [newProd, setNewProd] = useState({ name: '', category: 'Beverages', price: '', stock: '25' });

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const q = search.toLowerCase();
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.includes(q));
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, search]);

  function addToCart(product) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.sku === product.sku);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map((item) =>
          item.sku === product.sku ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          sku: product.sku,
          name: product.name,
          category: product.category,
          unitPrice: product.price,
          qty: 1,
          maxStock: product.stock,
        },
      ];
    });
  }

  function updateQty(sku, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.sku !== sku) return item;
          const nextQty = Math.min(item.maxStock, item.qty + delta);
          return nextQty > 0 ? { ...item, qty: nextQty } : null;
        })
        .filter(Boolean)
    );
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const code = promoCode.trim().toUpperCase();
    if (code === 'WELCOME10') return subtotal * 0.1;
    if (code === 'VIP20') return subtotal * 0.2;
    if (code === 'SAVE5') return Math.min(subtotal, 5);
    const val = Number(discountValue || 0);
    if (discountType === 'PERCENT' && val > 0) return subtotal * (Math.min(100, val) / 100);
    if (discountType === 'FIXED' && val > 0) return Math.min(subtotal, val);
    return 0;
  }, [subtotal, promoCode, discountType, discountValue]);

  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxable * 0.08;
  const grandTotal = taxable + taxAmount;
  const parsedTender = Number(amountTendered || 0);
  const changeDue = paymentMethod === 'CASH' && parsedTender >= grandTotal ? parsedTender - grandTotal : 0;

  async function handleCheckout(e) {
    e.preventDefault();
    if (cart.length === 0) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await posApi.checkoutSale({
        items: cart,
        customerName,
        promoCode,
        discountType,
        discountValue: Number(discountValue || 0),
        paymentMethod,
        amountTendered: paymentMethod === 'CASH' ? Number(amountTendered || grandTotal) : grandTotal,
      });
      setLatestReceipt(res.receipt);
      setCart([]);
      setPromoCode('');
      setDiscountValue('');
      setAmountTendered('');
      await onSaleCompleted();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    if (!newProd.name || !newProd.price) return;
    await posApi.createProduct({
      name: newProd.name,
      category: newProd.category,
      price: Number(newProd.price),
      stock: Number(newProd.stock || 20),
    });
    setNewProd({ name: '', category: 'Beverages', price: '', stock: '25' });
    setShowNewProd(false);
    await onProductAdded();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-sky-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Scan barcode or search SKU / product name..."
                className="w-full rounded-xl border border-sky-100 bg-sky-50/40 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowNewProd(!showNewProd)}
              className="flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <PackagePlus className="h-4 w-4" />
              Add SKU
            </button>
          </div>

          {showNewProd && (
            <form
              onSubmit={handleCreateProduct}
              className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-sky-100 bg-sky-50/60 p-4 sm:grid-cols-4"
            >
              <input
                required
                placeholder="Item name"
                value={newProd.name}
                onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs"
              />
              <input
                placeholder="Category"
                value={newProd.category}
                onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs"
              />
              <input
                required
                type="number"
                step="0.01"
                placeholder="Price ($)"
                value={newProd.price}
                onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Save Product
              </button>
            </form>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-sky-500 text-white'
                    : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredProducts.map((product) => (
              <button
                key={product.sku}
                type="button"
                disabled={product.stock <= 0}
                onClick={() => addToCart(product)}
                className="group flex flex-col justify-between rounded-xl border border-sky-100 bg-white p-4 text-left transition hover:border-sky-400 hover:bg-sky-50/40 disabled:opacity-50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-sky-600">{product.sku}</span>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900 group-hover:text-sky-700">
                      {product.name}
                    </h3>
                  </div>
                  <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sm font-bold text-sky-700">
                    ${product.price.toFixed(2)}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>{product.category}</span>
                  <span
                    className={`font-medium ${
                      product.stock <= 8 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  >
                    {product.stock} in stock
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {latestReceipt && (
          <div
            id="printable-receipt"
            className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-bold">
                  Sale Completed — {latestReceipt.receiptNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-4">
              <div>
                <span className="block text-slate-400">Customer</span>
                <strong className="text-slate-800">{latestReceipt.customerName}</strong>
              </div>
              <div>
                <span className="block text-slate-400">Grand Total</span>
                <strong className="text-sky-700">${latestReceipt.grandTotal.toFixed(2)}</strong>
              </div>
              <div>
                <span className="block text-slate-400">Tendered ({latestReceipt.paymentMethod})</span>
                <strong className="text-slate-800">${latestReceipt.amountTendered.toFixed(2)}</strong>
              </div>
              <div>
                <span className="block text-slate-400">Change Due</span>
                <strong className="text-emerald-600">${latestReceipt.changeDue.toFixed(2)}</strong>
              </div>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleCheckout}
        className="flex flex-col justify-between rounded-2xl border border-sky-100 bg-white p-5 shadow-xs lg:col-span-5"
      >
        <div>
          <div className="flex items-center justify-between border-b border-sky-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Current Basket</h2>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
              {cart.reduce((acc, i) => acc + i.qty, 0)} items
            </span>
          </div>

          <div className="mt-3">
            <label className="block text-xs font-medium text-slate-500">Customer Name</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-sky-100 bg-sky-50/40 px-3 py-2 text-xs font-medium text-slate-800 focus:border-sky-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="mt-4 max-h-60 space-y-2.5 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 py-10 text-center text-xs text-slate-500">
                Click any product card on the left to add items to the register.
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.sku}
                  className="flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50/30 p-3"
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <p className="truncate text-xs font-semibold text-slate-900">{item.name}</p>
                    <p className="text-[11px] text-slate-500">
                      ${item.unitPrice.toFixed(2)} each
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.sku, -1)}
                      className="rounded-lg border border-sky-200 bg-white p-1 text-slate-600 hover:bg-sky-50"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold text-slate-800">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.sku, 1)}
                      className="rounded-lg border border-sky-200 bg-white p-1 text-slate-600 hover:bg-sky-50"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateQty(item.sku, -999)}
                      className="ml-1 rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50/50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
              <Tag className="h-3.5 w-3.5 text-sky-600" />
              <span>Discounts & Promo Code</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Code: WELCOME10 / SAVE5"
                className="rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs uppercase"
              />
              <div className="flex gap-1">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="rounded-lg border border-sky-200 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="NONE">Manual</option>
                  <option value="PERCENT">%</option>
                  <option value="FIXED">$</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-sky-200 bg-white px-2 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700">Payment Method</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {[
                { id: 'CASH', label: 'Cash', icon: Banknote },
                { id: 'CARD', label: 'Card', icon: CreditCard },
                { id: 'MOBILE_PAY', label: 'Mobile', icon: Smartphone },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-sky-500 bg-sky-500 text-white'
                        : 'border-sky-100 bg-white text-slate-600 hover:bg-sky-50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'CASH' && (
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-sky-100 bg-sky-50/40 px-3 py-2">
                <span className="text-xs font-medium text-slate-600">Cash Tendered ($)</span>
                <input
                  type="number"
                  step="0.01"
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  placeholder={grandTotal.toFixed(2)}
                  className="w-28 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-right text-xs font-bold text-slate-900"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-sky-100 pt-4">
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-emerald-600">
              <span>Discount</span>
              <span>-${discountAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Sales Tax (8%)</span>
              <span>${taxAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-1.5 text-base font-bold text-slate-900">
              <span>Total Due</span>
              <span className="text-sky-600">${grandTotal.toFixed(2)}</span>
            </div>
            {paymentMethod === 'CASH' && changeDue > 0 && (
              <div className="flex justify-between rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                <span>Change Due</span>
                <span>${changeDue.toFixed(2)}</span>
              </div>
            )}
          </div>

          {errorMsg && <p className="mt-2 text-xs font-medium text-rose-600">{errorMsg}</p>}

          <button
            type="submit"
            disabled={cart.length === 0 || submitting}
            className="mt-4 w-full rounded-xl bg-sky-500 py-3 text-sm font-bold text-white shadow-sm shadow-sky-200 transition hover:bg-sky-600 disabled:opacity-50"
          >
            {submitting ? 'Processing Sale...' : `Complete Sale • $${grandTotal.toFixed(2)}`}
          </button>
        </div>
      </form>
    </div>
  );
}

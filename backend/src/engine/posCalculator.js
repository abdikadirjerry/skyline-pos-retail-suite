import crypto from 'node:crypto';

export const PROMO_CODES = {
  WELCOME10: { code: 'WELCOME10', label: '10% Welcome Discount', type: 'PERCENT', value: 10 },
  SAVE5: { code: 'SAVE5', label: '$5.00 Instant Basket Off', type: 'FIXED', value: 5 },
  VIP20: { code: 'VIP20', label: '20% Loyalty Member Off', type: 'PERCENT', value: 20 },
};

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function calculateCartTotals({
  items = [],
  discountType = 'NONE',
  discountValue = 0,
  promoCode = '',
  taxRate = 0.08,
  paymentMethod = 'CASH',
  amountTendered = 0,
}) {
  const normalizedItems = items.map((item) => {
    const qty = Math.max(1, Number(item.qty || 1));
    const unitPrice = round2(item.unitPrice || 0);
    const lineSubtotal = round2(qty * unitPrice);
    return {
      sku: String(item.sku),
      name: String(item.name),
      category: String(item.category || 'General'),
      qty,
      unitPrice,
      lineSubtotal,
      returnedQty: Number(item.returnedQty || 0),
    };
  });

  const subtotal = round2(normalizedItems.reduce((acc, i) => acc + i.lineSubtotal, 0));

  let appliedDiscountType = discountType;
  let appliedDiscountValue = Number(discountValue || 0);
  let appliedPromo = null;

  const cleanCode = String(promoCode || '').trim().toUpperCase();
  if (cleanCode && PROMO_CODES[cleanCode]) {
    appliedPromo = PROMO_CODES[cleanCode];
    appliedDiscountType = appliedPromo.type;
    appliedDiscountValue = appliedPromo.value;
  }

  let discountAmount = 0;
  if (appliedDiscountType === 'PERCENT' && appliedDiscountValue > 0) {
    discountAmount = round2(subtotal * (Math.min(100, appliedDiscountValue) / 100));
  } else if (appliedDiscountType === 'FIXED' && appliedDiscountValue > 0) {
    discountAmount = round2(Math.min(subtotal, appliedDiscountValue));
  }

  const taxableAmount = round2(Math.max(0, subtotal - discountAmount));
  const taxAmount = round2(taxableAmount * Number(taxRate));
  const grandTotal = round2(taxableAmount + taxAmount);

  const tendered =
    paymentMethod === 'CASH'
      ? round2(Math.max(grandTotal, Number(amountTendered || grandTotal)))
      : grandTotal;
  const changeDue = paymentMethod === 'CASH' ? round2(Math.max(0, tendered - grandTotal)) : 0;

  return {
    items: normalizedItems,
    subtotal,
    discountType: appliedDiscountType,
    discountValue: appliedDiscountValue,
    promoCode: appliedPromo ? appliedPromo.code : cleanCode || null,
    discountAmount,
    taxRate: Number(taxRate),
    taxAmount,
    grandTotal,
    paymentMethod,
    amountTendered: tendered,
    changeDue,
  };
}

export function buildReceiptDocument({
  cartInput,
  cashierName = 'Abdikadir (Register #01)',
  customerName = 'Walk-in Customer',
  taxRate = 0.08,
}) {
  const totals = calculateCartTotals({ ...cartInput, taxRate });
  const now = new Date();
  const receiptNumber = `RCP-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${crypto.randomInt(1000, 9999)}`;

  return {
    receiptNumber,
    createdAt: now.toISOString(),
    cashierName,
    customerName: String(customerName || 'Walk-in Customer').trim(),
    status: 'COMPLETED',
    ...totals,
    refundedTotal: 0,
  };
}

export function calculateReturnRefund(receipt, returnItems = []) {
  let refundSubtotal = 0;
  const processedLines = [];

  for (const reqLine of returnItems) {
    const orig = receipt.items.find((i) => i.sku === reqLine.sku);
    if (!orig) continue;
    const availableToReturn = orig.qty - (orig.returnedQty || 0);
    const qtyToReturn = Math.min(availableToReturn, Math.max(0, Number(reqLine.qty || 0)));
    if (qtyToReturn <= 0) continue;

    const lineValue = round2(qtyToReturn * orig.unitPrice);
    refundSubtotal = round2(refundSubtotal + lineValue);
    processedLines.push({
      sku: orig.sku,
      name: orig.name,
      qty: qtyToReturn,
      unitPrice: orig.unitPrice,
      lineRefund: lineValue,
    });
  }

  const discountRatio = receipt.subtotal > 0 ? receipt.discountAmount / receipt.subtotal : 0;
  const proportionalDiscount = round2(refundSubtotal * discountRatio);
  const taxableRefund = round2(Math.max(0, refundSubtotal - proportionalDiscount));
  const taxRefund = round2(taxableRefund * Number(receipt.taxRate || 0.08));
  const totalRefund = round2(taxableRefund + taxRefund);

  return {
    processedLines,
    refundSubtotal,
    taxRefund,
    totalRefund,
  };
}

export function buildDailyZReport({ receipts = [], returns = [], cashEvents = [], products = [] }) {
  const grossSales = round2(receipts.reduce((sum, r) => sum + r.subtotal, 0));
  const totalDiscounts = round2(receipts.reduce((sum, r) => sum + r.discountAmount, 0));
  const totalTax = round2(receipts.reduce((sum, r) => sum + r.taxAmount, 0));
  const totalRefunds = round2(returns.reduce((sum, ret) => sum + ret.totalRefund, 0));
  const netSales = round2(grossSales - totalDiscounts - totalRefunds);
  const netCollectedWithTax = round2(
    receipts.reduce((sum, r) => sum + r.grandTotal, 0) - totalRefunds
  );

  const byMethod = { CASH: 0, CARD: 0, MOBILE_PAY: 0 };
  for (const r of receipts) {
    const key = byMethod[r.paymentMethod] !== undefined ? r.paymentMethod : 'CASH';
    byMethod[key] = round2(byMethod[key] + r.grandTotal);
  }

  const skuMap = new Map();
  for (const r of receipts) {
    for (const item of r.items) {
      const prev = skuMap.get(item.sku) || {
        sku: item.sku,
        name: item.name,
        unitsSold: 0,
        revenue: 0,
      };
      prev.unitsSold += item.qty;
      prev.revenue = round2(prev.revenue + item.lineSubtotal);
      skuMap.set(item.sku, prev);
    }
  }

  const topProducts = [...skuMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const lowStockCount = products.filter((p) => p.stock <= 8).length;

  let openingFloat = 0;
  let cashSales = 0;
  let cashDrops = 0;
  let cashRefunds = 0;

  for (const ev of cashEvents) {
    if (ev.type === 'OPEN_FLOAT') openingFloat = round2(openingFloat + ev.amount);
    if (ev.type === 'CASH_SALE') cashSales = round2(cashSales + ev.amount);
    if (ev.type === 'CASH_DROP' || ev.type === 'PAY_OUT') cashDrops = round2(cashDrops + ev.amount);
    if (ev.type === 'CASH_REFUND') cashRefunds = round2(cashRefunds + ev.amount);
  }

  const expectedDrawerCash = round2(openingFloat + cashSales - cashDrops - cashRefunds);

  return {
    generatedAt: new Date().toISOString(),
    transactionCount: receipts.length,
    returnCount: returns.length,
    grossSales,
    totalDiscounts,
    totalTax,
    totalRefunds,
    netSales,
    netCollectedWithTax,
    paymentBreakdown: byMethod,
    topProducts,
    lowStockCount,
    cashDrawer: {
      openingFloat,
      cashSales,
      cashDrops,
      cashRefunds,
      expectedDrawerCash,
    },
  };
}

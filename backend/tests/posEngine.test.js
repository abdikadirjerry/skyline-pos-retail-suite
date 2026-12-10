import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyZReport,
  buildReceiptDocument,
  calculateCartTotals,
  calculateReturnRefund,
} from '../src/engine/posCalculator.js';

test('POS calculator applies promo code discount, sales tax, and cash change accurately', () => {
  const totals = calculateCartTotals({
    items: [
      { sku: 'POS-1001', name: 'Espresso Roast', category: 'Beverages', qty: 2, unitPrice: 25.0 },
    ],
    promoCode: 'WELCOME10',
    taxRate: 0.08,
    paymentMethod: 'CASH',
    amountTendered: 50.0,
  });

  assert.equal(totals.subtotal, 50.0);
  assert.equal(totals.discountAmount, 5.0);
  assert.equal(totals.taxAmount, 3.6);
  assert.equal(totals.grandTotal, 48.6);
  assert.equal(totals.changeDue, 1.4);
});

test('Return calculator computes proportional discount and tax refund', () => {
  const receipt = buildReceiptDocument({
    taxRate: 0.08,
    cartInput: {
      items: [
        { sku: 'POS-1001', name: 'Espresso Roast', qty: 2, unitPrice: 20.0 },
      ],
      discountType: 'PERCENT',
      discountValue: 10,
      paymentMethod: 'CARD',
    },
  });

  const refund = calculateReturnRefund(receipt, [{ sku: 'POS-1001', qty: 1 }]);
  assert.equal(refund.refundSubtotal, 20.0);
  assert.equal(refund.taxRefund, 1.44);
  assert.equal(refund.totalRefund, 19.44);
});

test('Daily Z-report reconciles net sales and expected cash drawer float', () => {
  const r1 = buildReceiptDocument({
    taxRate: 0.08,
    cartInput: {
      items: [{ sku: 'POS-1002', name: 'Oat Milk', qty: 2, unitPrice: 5.0 }],
      paymentMethod: 'CASH',
      amountTendered: 15.0,
    },
  });

  const report = buildDailyZReport({
    receipts: [r1],
    returns: [],
    products: [{ sku: 'POS-1002', stock: 4 }],
    cashEvents: [
      { type: 'OPEN_FLOAT', amount: 200.0 },
      { type: 'CASH_SALE', amount: r1.grandTotal },
      { type: 'CASH_DROP', amount: 50.0 },
    ],
  });

  assert.equal(report.grossSales, 10.0);
  assert.equal(report.lowStockCount, 1);
  assert.equal(report.cashDrawer.expectedDrawerCash, 160.8);
});

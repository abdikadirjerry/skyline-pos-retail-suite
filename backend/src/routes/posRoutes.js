import crypto from 'node:crypto';
import { Router } from 'express';
import {
  PROMO_CODES,
  buildDailyZReport,
  buildReceiptDocument,
  calculateReturnRefund,
} from '../engine/posCalculator.js';

export function createPosRouter(repo) {
  const router = Router();
  const taxRate = Number(process.env.TAX_RATE || 0.08);

  router.get('/health', async (_req, res) => {
    const [products, receipts, returns, cashEvents] = await Promise.all([
      repo.listProducts(),
      repo.listReceipts(),
      repo.listReturns(),
      repo.listCashEvents(),
    ]);
    const report = buildDailyZReport({ receipts, returns, cashEvents, products });
    res.json({
      status: 'ok',
      storageMode: repo.mode,
      mongoCompassUri: `${repo.mongoUri}/${repo.dbName}`,
      collections: ['products', 'receipts', 'returns', 'cash_drawer_events'],
      promoCodes: Object.values(PROMO_CODES),
      report,
    });
  });

  router.get('/products', async (_req, res) => {
    const products = await repo.listProducts();
    res.json({ products });
  });

  router.post('/products', async (req, res) => {
    const { name, category, price, stock, barcode } = req.body || {};
    if (!name || price === undefined) {
      res.status(400).json({ error: 'Product name and price are required' });
      return;
    }
    const prod = {
      sku: `POS-${crypto.randomInt(2000, 9999)}`,
      name: String(name).trim(),
      category: String(category || 'General').trim(),
      price: Number(price),
      stock: Number(stock ?? 20),
      barcode: String(barcode || crypto.randomInt(8902000, 8909999)),
    };
    await repo.createProduct(prod);
    res.status(201).json({ product: prod });
  });

  router.get('/receipts', async (_req, res) => {
    const receipts = await repo.listReceipts();
    res.json({ receipts });
  });

  router.post('/sales', async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Cart must contain at least one item' });
      return;
    }

    const receipt = buildReceiptDocument({
      cartInput: body,
      cashierName: body.cashierName || 'Abdikadir (Register #01)',
      customerName: body.customerName || 'Walk-in Customer',
      taxRate,
    });

    await repo.saveReceipt(receipt);

    for (const item of receipt.items) {
      await repo.adjustProductStock(item.sku, -item.qty);
    }

    if (receipt.paymentMethod === 'CASH') {
      await repo.addCashEvent({
        eventId: `CSH-${crypto.randomInt(1000, 9999)}`,
        type: 'CASH_SALE',
        amount: receipt.grandTotal,
        note: `Cash Sale ${receipt.receiptNumber}`,
        cashier: 'Abdikadir',
        createdAt: receipt.createdAt,
      });
    }

    res.status(201).json({ receipt });
  });

  router.get('/returns', async (_req, res) => {
    const returns = await repo.listReturns();
    res.json({ returns });
  });

  router.post('/returns', async (req, res) => {
    const { receiptNumber, items, reason, refundMethod } = req.body || {};
    const receipt = await repo.findReceipt(String(receiptNumber || '').trim());
    if (!receipt) {
      res.status(404).json({ error: 'Receipt number not found' });
      return;
    }

    const calc = calculateReturnRefund(receipt, items || []);
    if (calc.processedLines.length === 0) {
      res.status(400).json({ error: 'No eligible returnable item quantities selected' });
      return;
    }

    const updatedItems = receipt.items.map((orig) => {
      const matched = calc.processedLines.find((l) => l.sku === orig.sku);
      if (!matched) return orig;
      return { ...orig, returnedQty: (orig.returnedQty || 0) + matched.qty };
    });

    for (const line of calc.processedLines) {
      await repo.adjustProductStock(line.sku, line.qty);
    }

    const newRefundedTotal = Math.round((receipt.refundedTotal + calc.totalRefund) * 100) / 100;
    const allReturned = updatedItems.every((i) => i.returnedQty >= i.qty);
    const nextStatus = allReturned ? 'REFUNDED' : 'PARTIAL_REFUND';

    const updatedReceipt = await repo.updateReceiptAfterReturn(
      receipt.receiptNumber,
      updatedItems,
      newRefundedTotal,
      nextStatus
    );

    const returnRecord = {
      returnId: `RET-${crypto.randomInt(1000, 9999)}`,
      receiptNumber: receipt.receiptNumber,
      reason: String(reason || 'Customer Return').trim(),
      refundMethod: refundMethod || receipt.paymentMethod,
      items: calc.processedLines,
      refundSubtotal: calc.refundSubtotal,
      taxRefund: calc.taxRefund,
      totalRefund: calc.totalRefund,
      createdAt: new Date().toISOString(),
    };

    await repo.saveReturn(returnRecord);

    if (returnRecord.refundMethod === 'CASH') {
      await repo.addCashEvent({
        eventId: `CSH-${crypto.randomInt(1000, 9999)}`,
        type: 'CASH_REFUND',
        amount: returnRecord.totalRefund,
        note: `Cash Refund ${returnRecord.returnId} (${receipt.receiptNumber})`,
        cashier: 'Abdikadir',
        createdAt: returnRecord.createdAt,
      });
    }

    res.status(201).json({ returnRecord, updatedReceipt });
  });

  router.get('/cash-drawer', async (_req, res) => {
    const [events, receipts, returns, products] = await Promise.all([
      repo.listCashEvents(),
      repo.listReceipts(),
      repo.listReturns(),
      repo.listProducts(),
    ]);
    const report = buildDailyZReport({ receipts, returns, cashEvents: events, products });
    res.json({ events, summary: report.cashDrawer });
  });

  router.post('/cash-drawer', async (req, res) => {
    const { type, amount, note, cashier } = req.body || {};
    const validTypes = ['OPEN_FLOAT', 'CASH_DROP', 'PAY_OUT', 'SHIFT_CLOSE'];
    if (!validTypes.includes(type) || Number(amount) < 0) {
      res.status(400).json({ error: 'Invalid cash drawer operation type or amount' });
      return;
    }

    const ev = {
      eventId: `CSH-${crypto.randomInt(1000, 9999)}`,
      type,
      amount: Number(amount),
      note: String(note || type).trim(),
      cashier: String(cashier || 'Abdikadir').trim(),
      createdAt: new Date().toISOString(),
    };

    await repo.addCashEvent(ev);
    res.status(201).json({ event: ev });
  });

  router.get('/reports/daily', async (_req, res) => {
    const [products, receipts, returns, cashEvents] = await Promise.all([
      repo.listProducts(),
      repo.listReceipts(),
      repo.listReturns(),
      repo.listCashEvents(),
    ]);
    const report = buildDailyZReport({ receipts, returns, cashEvents, products });
    res.json({ report });
  });

  return router;
}

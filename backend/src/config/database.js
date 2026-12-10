import { MongoClient } from 'mongodb';
import { buildReceiptDocument } from '../engine/posCalculator.js';

export const DEFAULT_PRODUCTS = [
  { sku: 'POS-1001', name: 'Artisan Espresso Roast (1kg)', category: 'Beverages', price: 24.5, stock: 34, barcode: '8901001' },
  { sku: 'POS-1002', name: 'Oat Barista Milk (1L Pack)', category: 'Beverages', price: 4.25, stock: 58, barcode: '8901002' },
  { sku: 'POS-1003', name: 'Ceramic Pour-Over Dripper', category: 'Equipment', price: 32.0, stock: 14, barcode: '8901003' },
  { sku: 'POS-1004', name: 'Stainless Thermal Tumbler', category: 'Merchandise', price: 19.99, stock: 26, barcode: '8901004' },
  { sku: 'POS-1005', name: 'Butter Croissant Box (4pc)', category: 'Bakery', price: 11.5, stock: 19, barcode: '8901005' },
  { sku: 'POS-1006', name: 'Cold Brew Concentrate Bottle', category: 'Beverages', price: 14.0, stock: 29, barcode: '8901006' },
  { sku: 'POS-1007', name: 'Precision Digital Coffee Scale', category: 'Equipment', price: 45.0, stock: 7, barcode: '8901007' },
  { sku: 'POS-1008', name: 'Organic Matcha Tin (100g)', category: 'Beverages', price: 28.0, stock: 16, barcode: '8901008' },
];

const SEED_RECEIPT_1 = buildReceiptDocument({
  customerName: 'Amina Hassan',
  cashierName: 'Abdikadir (Register #01)',
  cartInput: {
    items: [
      { sku: 'POS-1001', name: 'Artisan Espresso Roast (1kg)', category: 'Beverages', qty: 2, unitPrice: 24.5 },
      { sku: 'POS-1005', name: 'Butter Croissant Box (4pc)', category: 'Bakery', qty: 1, unitPrice: 11.5 },
    ],
    promoCode: 'WELCOME10',
    paymentMethod: 'CARD',
  },
});

const SEED_RECEIPT_2 = buildReceiptDocument({
  customerName: 'Omar Farah',
  cashierName: 'Abdikadir (Register #01)',
  cartInput: {
    items: [
      { sku: 'POS-1004', name: 'Stainless Thermal Tumbler', category: 'Merchandise', qty: 1, unitPrice: 19.99 },
      { sku: 'POS-1002', name: 'Oat Barista Milk (1L Pack)', category: 'Beverages', qty: 2, unitPrice: 4.25 },
    ],
    paymentMethod: 'CASH',
    amountTendered: 40.0,
  },
});

export const DEFAULT_CASH_EVENTS = [
  {
    eventId: 'CSH-1001',
    type: 'OPEN_FLOAT',
    amount: 250.0,
    note: 'Morning Register #01 Opening Float',
    cashier: 'Abdikadir',
    createdAt: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
  },
  {
    eventId: 'CSH-1002',
    type: 'CASH_SALE',
    amount: SEED_RECEIPT_2.grandTotal,
    note: `Cash Sale ${SEED_RECEIPT_2.receiptNumber}`,
    cashier: 'Abdikadir',
    createdAt: SEED_RECEIPT_2.createdAt,
  },
];

export async function connectPosStorage(
  mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  dbName = process.env.MONGODB_DB || 'skyline_pos_retail'
) {
  try {
    const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 1800 });
    await client.connect();
    const db = client.db(dbName);

    const productsCol = db.collection('products');
    const receiptsCol = db.collection('receipts');
    const returnsCol = db.collection('returns');
    const cashCol = db.collection('cash_drawer_events');

    await productsCol.createIndex({ sku: 1 }, { unique: true });
    await receiptsCol.createIndex({ receiptNumber: 1 }, { unique: true });

    if ((await productsCol.countDocuments()) === 0) {
      await productsCol.insertMany(DEFAULT_PRODUCTS);
    }
    if ((await receiptsCol.countDocuments()) === 0) {
      await receiptsCol.insertMany([SEED_RECEIPT_1, SEED_RECEIPT_2]);
    }
    if ((await cashCol.countDocuments()) === 0) {
      await cashCol.insertMany(DEFAULT_CASH_EVENTS);
    }

    return {
      mode: 'mongodb',
      mongoUri,
      dbName,
      async listProducts() {
        return productsCol.find({}, { projection: { _id: 0 } }).sort({ sku: 1 }).toArray();
      },
      async createProduct(prod) {
        await productsCol.insertOne({ ...prod });
        return prod;
      },
      async adjustProductStock(sku, delta) {
        await productsCol.updateOne({ sku }, { $inc: { stock: delta } });
      },
      async listReceipts() {
        return receiptsCol.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
      },
      async findReceipt(receiptNumber) {
        return receiptsCol.findOne({ receiptNumber }, { projection: { _id: 0 } });
      },
      async saveReceipt(receipt) {
        await receiptsCol.insertOne({ ...receipt });
        return receipt;
      },
      async updateReceiptAfterReturn(receiptNumber, updatedItems, refundedTotal, status) {
        await receiptsCol.updateOne(
          { receiptNumber },
          { $set: { items: updatedItems, refundedTotal, status } }
        );
        return receiptsCol.findOne({ receiptNumber }, { projection: { _id: 0 } });
      },
      async listReturns() {
        return returnsCol.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
      },
      async saveReturn(ret) {
        await returnsCol.insertOne({ ...ret });
        return ret;
      },
      async listCashEvents() {
        return cashCol.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
      },
      async addCashEvent(ev) {
        await cashCol.insertOne({ ...ev });
        return ev;
      },
    };
  } catch {
    const productsMem = structuredClone(DEFAULT_PRODUCTS);
    const receiptsMem = structuredClone([SEED_RECEIPT_1, SEED_RECEIPT_2]);
    const returnsMem = [];
    const cashMem = structuredClone(DEFAULT_CASH_EVENTS);

    return {
      mode: 'memory',
      mongoUri,
      dbName,
      async listProducts() {
        return [...productsMem];
      },
      async createProduct(prod) {
        productsMem.push(prod);
        return prod;
      },
      async adjustProductStock(sku, delta) {
        const target = productsMem.find((p) => p.sku === sku);
        if (target) target.stock = Math.max(0, target.stock + delta);
      },
      async listReceipts() {
        return [...receiptsMem];
      },
      async findReceipt(receiptNumber) {
        return receiptsMem.find((r) => r.receiptNumber === receiptNumber) || null;
      },
      async saveReceipt(receipt) {
        receiptsMem.unshift(receipt);
        return receipt;
      },
      async updateReceiptAfterReturn(receiptNumber, updatedItems, refundedTotal, status) {
        const target = receiptsMem.find((r) => r.receiptNumber === receiptNumber);
        if (!target) return null;
        target.items = updatedItems;
        target.refundedTotal = refundedTotal;
        target.status = status;
        return { ...target };
      },
      async listReturns() {
        return [...returnsMem];
      },
      async saveReturn(ret) {
        returnsMem.unshift(ret);
        return ret;
      },
      async listCashEvents() {
        return [...cashMem];
      },
      async addCashEvent(ev) {
        cashMem.unshift(ev);
        return ev;
      },
    };
  }
}

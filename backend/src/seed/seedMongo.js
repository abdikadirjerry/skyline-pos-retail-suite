import 'dotenv/config';
import { connectPosStorage } from '../config/database.js';

async function seed() {
  const repo = await connectPosStorage();
  const products = await repo.listProducts();
  const receipts = await repo.listReceipts();
  console.log(
    JSON.stringify(
      {
        storageMode: repo.mode,
        compassUri: `${repo.mongoUri}/${repo.dbName}`,
        productsCount: products.length,
        receiptsCount: receipts.length,
      },
      null,
      2
    )
  );
  process.exit(0);
}

seed();

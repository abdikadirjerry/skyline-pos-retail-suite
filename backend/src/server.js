import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { connectPosStorage } from './config/database.js';
import { createPosRouter } from './routes/posRoutes.js';

const PORT = Number(process.env.PORT || 4095);

async function bootstrap() {
  const repo = await connectPosStorage();
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use('/api/pos', createPosRouter(repo));

  app.listen(PORT, () => {
    console.log(
      `[SkylinePOS API] Listening on http://127.0.0.1:${PORT} | storage=${repo.mode} (${repo.mongoUri}/${repo.dbName})`
    );
  });
}

bootstrap();

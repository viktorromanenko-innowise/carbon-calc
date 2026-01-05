import express from 'express';
import cors from 'cors';
import { pool } from './db';
import { createApiRouter } from './routes/api';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Подключаем наши маршруты
app.use('/api', createApiRouter(pool));

// Слушаем на 0.0.0.0 - это критически важно для Docker!
app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});
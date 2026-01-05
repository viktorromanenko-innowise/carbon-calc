import { Pool } from 'pg';

// Берем URL из переменной окружения, которую мы прописали в docker-compose
const connectionString = process.env.DATABASE_URL;

export const pool = new Pool({
  connectionString,
});

pool.on('connect', () => {
  console.log('Connected to PostgreSQL');
});
import express from 'express';
import cors from 'cors';
import { initDb } from './db.js';
import rfqRoutes from './routes/rfqs.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/rfqs', rfqRoutes);

app.use((err, req, res, next) => {
  if (err.code === '23505') return res.status(409).json({ error: 'Reference ID already exists' });
  if (err.code?.startsWith('22') || err.code?.startsWith('23')) return res.status(400).json({ error: 'Invalid or missing data' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

const port = process.env.PORT || 5000;
await initDb();
app.listen(port, () => console.log(`API running on http://localhost:${port}`));

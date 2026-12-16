// Сервер REST API (ExpressJS) для Web-приложения частной поликлиники
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const routes = require('./routes');
const { errorHandler } = require('./middleware/errorHandler');
const pool = require('./config/db');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'polyclinic' });
  } catch (e) {
    res.status(503).json({ status: 'db_unavailable', error: e.message });
  }
});

app.use('/api', routes);

// 404
app.use((req, res) => res.status(404).json({ error: 'Ресурс не найден' }));
app.use(errorHandler);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`API сервер запущен: http://localhost:${PORT}`));

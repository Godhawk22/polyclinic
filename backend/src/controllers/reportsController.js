const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

const toDbDate = (v) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Некорректная дата');
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

// Отчёт по приёмам (вьюха visits_report) с фильтрами по периоду/статусу
exports.visitsReport = asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.from) { where += ' AND visit_date >= ?'; params.push(toDbDate(req.query.from)); }
  if (req.query.to) { where += ' AND visit_date <= ?'; params.push(toDbDate(req.query.to)); }
  if (req.query.status) { where += ' AND status = ?'; params.push(req.query.status); }
  const [rows] = await pool.query(
    `SELECT * FROM visits_report ${where} ORDER BY visit_date, visit_id`, params);
  res.json(rows);
});

// Выручка по специализациям (вьюха v_specialization_revenue)
exports.specializationRevenue = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM v_specialization_revenue ORDER BY revenue DESC');
  res.json(rows);
});

// Сводная статистика для главной страницы
exports.stats = asyncHandler(async (req, res) => {
  const [[counts]] = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM patients)   AS patients_count,
      (SELECT COUNT(*) FROM doctors)    AS doctors_count,
      (SELECT COUNT(*) FROM services WHERE is_active = TRUE) AS services_count,
      (SELECT COUNT(*) FROM visits WHERE status = 'scheduled') AS scheduled_count,
      (SELECT COUNT(*) FROM visits WHERE status = 'completed') AS completed_count,
      (SELECT COALESCE(SUM(total_amount),0) FROM visits WHERE status='completed') AS revenue_total`);
  const [byStatus] = await pool.query(
    'SELECT status, COUNT(*) AS count FROM visits GROUP BY status');
  const [topServices] = await pool.query(`
    SELECT sv.name, SUM(vs.quantity) AS qty, SUM(vs.quantity * vs.price) AS amount
    FROM visit_services vs JOIN services sv ON sv.service_id = vs.service_id
    GROUP BY sv.service_id ORDER BY amount DESC LIMIT 5`);
  res.json({ ...counts, byStatus, topServices });
});

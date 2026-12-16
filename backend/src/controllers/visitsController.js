const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

const toDbDate = (v) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Некорректная дата приёма');
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

const BASE_SELECT = `
  SELECT v.*,
         vp.short_name AS patient_name,
         CONCAT(d.last_name,' ',LEFT(d.first_name,1),'.',IFNULL(LEFT(d.middle_name,1),''),'.') AS doctor_name,
         s.name AS specialization,
         COALESCE((SELECT SUM(vs.quantity * vs.price) FROM visit_services vs
                   WHERE vs.visit_id = v.visit_id), 0) AS gross_amount,
         COALESCE((SELECT GROUP_CONCAT(CONCAT(sv.name,' x',vs.quantity) SEPARATOR '; ')
                   FROM visit_services vs JOIN services sv ON sv.service_id = vs.service_id
                   WHERE vs.visit_id = v.visit_id), '') AS services_list
  FROM visits v
  JOIN patients p ON p.patient_id = v.patient_id
  JOIN v_patient_initials vp ON vp.patient_id = v.patient_id
  JOIN doctors d ON d.doctor_id = v.doctor_id
  JOIN specializations s ON s.specialization_id = d.specialization_id`;

exports.list = asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  const { status, doctor_id, patient_id, from, to } = req.query;
  if (status) { where += ' AND v.status = ?'; params.push(status); }
  if (doctor_id) { where += ' AND v.doctor_id = ?'; params.push(Number(doctor_id)); }
  if (patient_id) { where += ' AND v.patient_id = ?'; params.push(Number(patient_id)); }
  if (from) { where += ' AND v.visit_date >= ?'; params.push(toDbDate(from)); }
  if (to) { where += ' AND v.visit_date <= ?'; params.push(toDbDate(to)); }
  const [rows] = await pool.query(
    `${BASE_SELECT} ${where} ORDER BY v.visit_date DESC LIMIT 500`, params);
  res.json(rows);
});

exports.getOne = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[visit]] = await pool.query(`${BASE_SELECT} WHERE v.visit_id = ?`, [id]);
  if (!visit) throw new ApiError(404, 'Приём не найден');
  const [services] = await pool.query(
    `SELECT vs.*, sv.name, sv.category FROM visit_services vs
     JOIN services sv ON sv.service_id = vs.service_id WHERE vs.visit_id = ?`, [id]);
  res.json({ ...visit, services });
});

// Расчёт стоимости: сумма услуг минус максимальная скидка пациента
async function calcAmounts(patientId, services, conn = pool) {
  let gross = 0;
  for (const s of services) {
    const [[svc]] = await conn.query('SELECT * FROM services WHERE service_id = ?',
      [Number(s.service_id)]);
    if (!svc) throw new ApiError(400, `Услуга ${s.service_id} не найдена`);
    gross += Number(svc.price) * Math.max(1, Number(s.quantity) || 1);
  }
  const [[disc]] = await conn.query(
    `SELECT COALESCE(MAX(d.percent), 0) AS percent FROM patient_discounts pd
     JOIN discounts d ON d.discount_id = pd.discount_id WHERE pd.patient_id = ?`,
    [patientId]);
  const discountAmount = +(gross * Number(disc.percent) / 100).toFixed(2);
  return { gross, discountAmount, total: +(gross - discountAmount).toFixed(2) };
}

exports.previewPrice = asyncHandler(async (req, res) => {
  const { patient_id, services = [] } = req.body;
  if (!patient_id) throw new ApiError(400, 'Укажите пациента');
  const amounts = await calcAmounts(Number(patient_id), services);
  res.json(amounts);
});

exports.create = asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, visit_date, status = 'scheduled',
          diagnosis, prescription, notes, services = [] } = req.body;
  if (!patient_id || !doctor_id || !visit_date)
    throw new ApiError(400, 'Обязательны: пациент, врач и дата приёма');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    // Проверка существования пациента/врача
    const [[p]] = await conn.query('SELECT patient_id FROM patients WHERE patient_id = ?',
      [Number(patient_id)]);
    if (!p) throw new ApiError(400, 'Пациент не найден');
    const [[d]] = await conn.query('SELECT doctor_id FROM doctors WHERE doctor_id = ?',
      [Number(doctor_id)]);
    if (!d) throw new ApiError(400, 'Врач не найден');

    let total = null, discountAmount = null;
    if (status === 'completed' && services.length) {
      const a = await calcAmounts(Number(patient_id), services);
      total = a.total; discountAmount = a.discountAmount;
    }

    const [r] = await conn.query(
      `INSERT INTO visits (patient_id, doctor_id, visit_date, status, diagnosis,
       prescription, total_amount, discount_amount, notes) VALUES (?,?,?,?,?,?,?,?,?)`,
      [Number(patient_id), Number(doctor_id), toDbDate(visit_date), status,
       diagnosis || null, prescription || null, total, discountAmount, notes || null]);
    const visitId = r.insertId;

    for (const s of services) {
      const [[svc]] = await conn.query('SELECT * FROM services WHERE service_id = ?',
        [Number(s.service_id)]);
      if (!svc) throw new ApiError(400, `Услуга ${s.service_id} не найдена`);
      await conn.query(
        `INSERT INTO visit_services (visit_id, service_id, quantity, price)
         VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
        [visitId, svc.service_id, Math.max(1, Number(s.quantity) || 1), svc.price]);
    }
    await conn.commit();
    const [[row]] = await pool.query(`${BASE_SELECT} WHERE v.visit_id = ?`, [visitId]);
    res.status(201).json(row);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

exports.update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { patient_id, doctor_id, visit_date, status,
          diagnosis, prescription, notes, services } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[v]] = await conn.query('SELECT * FROM visits WHERE visit_id = ?', [id]);
    if (!v) throw new ApiError(404, 'Приём не найден');

    const pid = Number(patient_id || v.patient_id);
    let total = v.total_amount, discountAmount = v.discount_amount;

    if (Array.isArray(services)) {
      await conn.query('DELETE FROM visit_services WHERE visit_id = ?', [id]);
      for (const s of services) {
        const [[svc]] = await conn.query('SELECT * FROM services WHERE service_id = ?',
          [Number(s.service_id)]);
        if (!svc) throw new ApiError(400, `Услуга ${s.service_id} не найдена`);
        await conn.query(
          'INSERT INTO visit_services (visit_id, service_id, quantity, price) VALUES (?,?,?,?)',
          [id, svc.service_id, Math.max(1, Number(s.quantity) || 1), svc.price]);
      }
      const [[{ cnt }]] = await conn.query(
        'SELECT COUNT(*) AS cnt FROM visit_services WHERE visit_id = ?', [id]);
      if (cnt) {
        const [rows] = await conn.query(
          'SELECT service_id, quantity FROM visit_services WHERE visit_id = ?', [id]);
        const a = await calcAmounts(pid, rows, conn);
        total = a.total; discountAmount = a.discountAmount;
      } else { total = null; discountAmount = null; }
    }
    if (status && status !== 'completed') { /* суммы сохраняем как есть */ }

    const [r] = await conn.query(
      `UPDATE visits SET patient_id=?, doctor_id=?, visit_date=?, status=?,
       diagnosis=?, prescription=?, notes=?, total_amount=?, discount_amount=?
       WHERE visit_id=?`,
      [pid, Number(doctor_id || v.doctor_id),
       toDbDate(visit_date || v.visit_date), status || v.status,
       diagnosis ?? v.diagnosis, prescription ?? v.prescription,
       notes ?? v.notes, total, discountAmount, id]);
    if (!r.affectedRows && !services) throw new ApiError(404, 'Приём не найден');
    await conn.commit();
    const [[row]] = await pool.query(`${BASE_SELECT} WHERE v.visit_id = ?`, [id]);
    res.json(row);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

exports.remove = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM visits WHERE visit_id = ?',
    [Number(req.params.id)]);
  if (!r.affectedRows) throw new ApiError(404, 'Приём не найден');
  res.json({ deleted: true });
});

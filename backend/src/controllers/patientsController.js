const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

const toDbDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Некорректная дата');
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

exports.list = asyncHandler(async (req, res) => {
  const { search = '', limit = 100, offset = 0 } = req.query;
  const [rows] = await pool.query(
    `SELECT p.*, vp.short_name,
            COALESCE(GROUP_CONCAT(DISTINCT CONCAT(dd.name,' (',dd.percent,'%)')
              SEPARATOR ', '), '') AS discounts
     FROM patients p
     LEFT JOIN v_patient_initials vp ON vp.patient_id = p.patient_id
     LEFT JOIN patient_discounts pd ON pd.patient_id = p.patient_id
     LEFT JOIN discounts dd ON dd.discount_id = pd.discount_id
     WHERE (? = '' OR CONCAT_WS(' ', p.last_name, p.first_name, p.middle_name) LIKE ?
            OR p.phone LIKE ? OR vp.short_name LIKE ?)
     GROUP BY p.patient_id
     ORDER BY p.last_name, p.first_name
     LIMIT ? OFFSET ?`,
    [search, `%${search}%`, `%${search}%`, `%${search}%`,
     Number(limit), Number(offset)]
  );
  res.json(rows);
});

exports.getOne = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[patient]] = await pool.query(
    `SELECT p.*, vp.short_name FROM patients p
     JOIN v_patient_initials vp ON vp.patient_id = p.patient_id
     WHERE p.patient_id = ?`, [id]);
  if (!patient) throw new ApiError(404, 'Пациент не найден');
  const [visits] = await pool.query(
    `SELECT v.*, CONCAT(d.last_name,' ',LEFT(d.first_name,1),'.',IFNULL(LEFT(d.middle_name,1),''),'.') AS doctor
     FROM visits v JOIN doctors d ON d.doctor_id = v.doctor_id
     WHERE v.patient_id = ? ORDER BY v.visit_date DESC`, [id]);
  const [discounts] = await pool.query(
    `SELECT dd.* FROM patient_discounts pd
     JOIN discounts dd ON dd.discount_id = pd.discount_id
     WHERE pd.patient_id = ?`, [id]);
  res.json({ ...patient, visits, discounts });
});

exports.create = asyncHandler(async (req, res) => {
  const { last_name, first_name, middle_name, birth_date, phone,
          email, address, insurance_policy } = req.body;
  if (!last_name || !first_name || !birth_date || !phone)
    throw new ApiError(400, 'Обязательны: фамилия, имя, дата рождения, телефон');
  const [r] = await pool.query(
    `INSERT INTO patients (last_name, first_name, middle_name, birth_date,
      phone, email, address, insurance_policy) VALUES (?,?,?,?,?,?,?,?)`,
    [last_name.trim(), first_name.trim(), middle_name?.trim() || null,
     toDbDate(birth_date), phone.trim(), email || null, address || null,
     insurance_policy || null]);
  const [[row]] = await pool.query('SELECT * FROM patients WHERE patient_id = ?',
    [r.insertId]);
  res.status(201).json(row);
});

exports.update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { last_name, first_name, middle_name, birth_date, phone,
          email, address, insurance_policy } = req.body;
  if (!last_name || !first_name || !birth_date || !phone)
    throw new ApiError(400, 'Обязательны: фамилия, имя, дата рождения, телефон');
  const [r] = await pool.query(
    `UPDATE patients SET last_name=?, first_name=?, middle_name=?, birth_date=?,
      phone=?, email=?, address=?, insurance_policy=? WHERE patient_id=?`,
    [last_name.trim(), first_name.trim(), middle_name?.trim() || null,
     toDbDate(birth_date), phone.trim(), email || null, address || null,
     insurance_policy || null, id]);
  if (!r.affectedRows) throw new ApiError(404, 'Пациент не найден');
  const [[row]] = await pool.query('SELECT * FROM patients WHERE patient_id = ?', [id]);
  res.json(row);
});

exports.remove = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM patients WHERE patient_id = ?',
    [Number(req.params.id)]);
  if (!r.affectedRows) throw new ApiError(404, 'Пациент не найден');
  res.json({ deleted: true });
});

// Скидки пациента
exports.getDiscounts = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT dd.* FROM patient_discounts pd
     JOIN discounts dd ON dd.discount_id = pd.discount_id
     WHERE pd.patient_id = ?`, [Number(req.params.id)]);
  res.json(rows);
});

exports.addDiscount = asyncHandler(async (req, res) => {
  const patientId = Number(req.params.id);
  const { discount_id } = req.body;
  try {
    await pool.query(
      'INSERT INTO patient_discounts (patient_id, discount_id) VALUES (?,?)',
      [patientId, Number(discount_id)]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Скидка уже назначена');
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw new ApiError(400, 'Некорректный пациент или скидка');
    throw e;
  }
  res.status(201).json({ patient_id: patientId, discount_id: Number(discount_id) });
});

exports.removeDiscount = asyncHandler(async (req, res) => {
  const [r] = await pool.query(
    'DELETE FROM patient_discounts WHERE patient_id = ? AND discount_id = ?',
    [Number(req.params.id), Number(req.params.discountId)]);
  if (!r.affectedRows) throw new ApiError(404, 'Назначение скидки не найдено');
  res.json({ deleted: true });
});

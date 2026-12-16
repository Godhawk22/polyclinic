const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

exports.list = asyncHandler(async (req, res) => {
  const { specialization_id, search = '' } = req.query;
  const params = [];
  let where = 'WHERE 1=1';
  if (specialization_id) {
    where += ' AND d.specialization_id = ?';
    params.push(Number(specialization_id));
  }
  if (search) {
    where += ` AND (CONCAT_WS(' ', d.last_name, d.first_name, d.middle_name) LIKE ?
               OR s.name LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }
  const [rows] = await pool.query(
    `SELECT d.*, s.name AS specialization,
            COUNT(v.visit_id) AS visits_count
     FROM doctors d
     JOIN specializations s ON s.specialization_id = d.specialization_id
     LEFT JOIN visits v ON v.doctor_id = d.doctor_id
     ${where}
     GROUP BY d.doctor_id
     ORDER BY d.last_name`, params);
  res.json(rows);
});

exports.getOne = asyncHandler(async (req, res) => {
  const [[doctor]] = await pool.query(
    `SELECT d.*, s.name AS specialization FROM doctors d
     JOIN specializations s ON s.specialization_id = d.specialization_id
     WHERE d.doctor_id = ?`, [Number(req.params.id)]);
  if (!doctor) throw new ApiError(404, 'Врач не найден');
  res.json(doctor);
});

exports.create = asyncHandler(async (req, res) => {
  const { last_name, first_name, middle_name, specialization_id,
          qualification, cabinet, phone, email } = req.body;
  if (!last_name || !first_name || !specialization_id)
    throw new ApiError(400, 'Обязательны: фамилия, имя, специализация');
  try {
    const [r] = await pool.query(
      `INSERT INTO doctors (last_name, first_name, middle_name, specialization_id,
       qualification, cabinet, phone, email) VALUES (?,?,?,?,?,?,?,?)`,
      [last_name.trim(), first_name.trim(), middle_name?.trim() || null,
       Number(specialization_id), qualification || null, cabinet || null,
       phone || null, email || null]);
    const [[row]] = await pool.query('SELECT * FROM doctors WHERE doctor_id = ?', [r.insertId]);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw new ApiError(400, 'Специализация не найдена');
    throw e;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { last_name, first_name, middle_name, specialization_id,
          qualification, cabinet, phone, email } = req.body;
  if (!last_name || !first_name || !specialization_id)
    throw new ApiError(400, 'Обязательны: фамилия, имя, специализация');
  try {
    const [r] = await pool.query(
      `UPDATE doctors SET last_name=?, first_name=?, middle_name=?, specialization_id=?,
       qualification=?, cabinet=?, phone=?, email=? WHERE doctor_id=?`,
      [last_name.trim(), first_name.trim(), middle_name?.trim() || null,
       Number(specialization_id), qualification || null, cabinet || null,
       phone || null, email || null, id]);
    if (!r.affectedRows) throw new ApiError(404, 'Изменений нет или врач не найден');
    const [[row]] = await pool.query('SELECT * FROM doctors WHERE doctor_id = ?', [id]);
    res.json(row);
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw new ApiError(400, 'Специализация не найдена');
    throw e;
  }
});

exports.remove = asyncHandler(async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM doctors WHERE doctor_id = ?',
      [Number(req.params.id)]);
    if (!r.affectedRows) throw new ApiError(404, 'Врач не найден');
    res.json({ deleted: true });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2')
      throw new ApiError(409, 'Нельзя удалить: у врача есть приём(ы)');
    throw e;
  }
});

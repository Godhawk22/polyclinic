const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

exports.list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM specializations ORDER BY name');
  res.json(rows);
});

exports.getOne = asyncHandler(async (req, res) => {
  const [[row]] = await pool.query(
    `SELECT s.*, COUNT(d.doctor_id) AS doctors_count
     FROM specializations s LEFT JOIN doctors d ON d.specialization_id = s.specialization_id
     WHERE s.specialization_id = ? GROUP BY s.specialization_id`,
    [Number(req.params.id)]);
  if (!row) throw new ApiError(404, 'Специализация не найдена');
  res.json(row);
});

exports.create = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new ApiError(400, 'Название обязательно');
  try {
    const [r] = await pool.query(
      'INSERT INTO specializations (name, description) VALUES (?,?)',
      [name.trim(), description || null]);
    const [[row]] = await pool.query('SELECT * FROM specializations WHERE specialization_id = ?',
      [r.insertId]);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Такая специализация уже существует');
    throw e;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, description } = req.body;
  if (!name) throw new ApiError(400, 'Название обязательно');
  try {
    const [r] = await pool.query(
      'UPDATE specializations SET name=?, description=? WHERE specialization_id=?',
      [name.trim(), description || null, id]);
    if (!r.affectedRows) throw new ApiError(404, 'Специализация не найдена');
    const [[row]] = await pool.query('SELECT * FROM specializations WHERE specialization_id = ?', [id]);
    res.json(row);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Такая специализация уже существует');
    throw e;
  }
});

exports.remove = asyncHandler(async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM specializations WHERE specialization_id = ?',
      [Number(req.params.id)]);
    if (!r.affectedRows) throw new ApiError(404, 'Специализация не найдена');
    res.json({ deleted: true });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2')
      throw new ApiError(409, 'Нельзя удалить: к специализации привязаны врачи');
    throw e;
  }
});

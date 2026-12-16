const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

exports.list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM discounts ORDER BY percent');
  res.json(rows);
});

exports.create = asyncHandler(async (req, res) => {
  const { name, percent, description } = req.body;
  if (!name || percent == null || Number(percent) < 0 || Number(percent) > 100)
    throw new ApiError(400, 'Обязательны: название и размер скидки (0..100)');
  try {
    const [r] = await pool.query(
      'INSERT INTO discounts (name, percent, description) VALUES (?,?,?)',
      [name.trim(), Number(percent), description || null]);
    const [[row]] = await pool.query('SELECT * FROM discounts WHERE discount_id = ?', [r.insertId]);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Такая скидка уже существует');
    throw e;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, percent, description } = req.body;
  if (!name || percent == null || Number(percent) < 0 || Number(percent) > 100)
    throw new ApiError(400, 'Обязательны: название и размер скидки (0..100)');
  try {
    const [r] = await pool.query(
      'UPDATE discounts SET name=?, percent=?, description=? WHERE discount_id=?',
      [name.trim(), Number(percent), description || null, id]);
    if (!r.affectedRows) throw new ApiError(404, 'Скидка не найдена');
    const [[row]] = await pool.query('SELECT * FROM discounts WHERE discount_id = ?', [id]);
    res.json(row);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Такая скидка уже существует');
    throw e;
  }
});

exports.remove = asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM discounts WHERE discount_id = ?',
    [Number(req.params.id)]);
  if (!r.affectedRows) throw new ApiError(404, 'Скидка не найдена');
  res.json({ deleted: true });
});

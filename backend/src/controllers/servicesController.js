const pool = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

exports.list = asyncHandler(async (req, res) => {
  const params = [];
  let where = 'WHERE 1=1';
  if (req.query.category) { where += ' AND category = ?'; params.push(req.query.category); }
  if (req.query.search) { where += ' AND name LIKE ?'; params.push(`%${req.query.search}%`); }
  if (req.query.active_only === 'true') where += ' AND is_active = TRUE';
  const [rows] = await pool.query(
    `SELECT * FROM services ${where} ORDER BY category, name`, params);
  res.json(rows);
});

exports.categories = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT DISTINCT category FROM services ORDER BY category');
  res.json(rows.map(r => r.category));
});

exports.getOne = asyncHandler(async (req, res) => {
  const [[row]] = await pool.query('SELECT * FROM services WHERE service_id = ?',
    [Number(req.params.id)]);
  if (!row) throw new ApiError(404, 'Услуга не найдена');
  res.json(row);
});

exports.create = asyncHandler(async (req, res) => {
  const { name, category, price, duration_min, is_active } = req.body;
  if (!name || !category || price == null || Number(price) < 0)
    throw new ApiError(400, 'Обязательны: наименование, категория, цена (>= 0)');
  const [r] = await pool.query(
    `INSERT INTO services (name, category, price, duration_min, is_active)
     VALUES (?,?,?,?,?)`,
    [name.trim(), category.trim(), Number(price),
     Number(duration_min) || 30, is_active === false ? 0 : 1]);
  const [[row]] = await pool.query('SELECT * FROM services WHERE service_id = ?', [r.insertId]);
  res.status(201).json(row);
});

exports.update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, category, price, duration_min, is_active } = req.body;
  if (!name || !category || price == null || Number(price) < 0)
    throw new ApiError(400, 'Обязательны: наименование, категория, цена (>= 0)');
  const [r] = await pool.query(
    `UPDATE services SET name=?, category=?, price=?, duration_min=?, is_active=?
     WHERE service_id=?`,
    [name.trim(), category.trim(), Number(price),
     Number(duration_min) || 30, is_active ? 1 : 0, id]);
  if (!r.affectedRows) throw new ApiError(404, 'Услуга не найдена');
  const [[row]] = await pool.query('SELECT * FROM services WHERE service_id = ?', [id]);
  res.json(row);
});

exports.remove = asyncHandler(async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM services WHERE service_id = ?',
      [Number(req.params.id)]);
    if (!r.affectedRows) throw new ApiError(404, 'Услуга не найдена');
    res.json({ deleted: true });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2')
      throw new ApiError(409, 'Нельзя удалить: услуга присутствует в приёмах. Отметьте её как неактивную.');
    throw e;
  }
});

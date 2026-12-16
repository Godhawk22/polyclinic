// Единый обработчик ошибок API
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Обёртка для async-контроллеров
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Финальный обработчик ошибок
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const message =
    status === 500 ? 'Внутренняя ошибка сервера' : err.message;
  if (status === 500) console.error(err);
  res.status(status).json({ error: message });
}

module.exports = { ApiError, asyncHandler, errorHandler };

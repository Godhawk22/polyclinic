export const fmtMoney = (v) =>
  v == null ? '—' : new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(v)) + ' ₽';

export const fmtDate = (v) => v ? new Date(v).toLocaleString('ru-RU',
  { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const fmtShortDate = (v) => v ? new Date(v).toLocaleDateString('ru-RU') : '—';

export const STATUS_LABELS = { scheduled: 'Запланирован', completed: 'Завершён', cancelled: 'Отменён' };

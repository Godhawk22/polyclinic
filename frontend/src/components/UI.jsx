export function StatusBadge({ status }) {
  const labels = { scheduled: 'Запланирован', completed: 'Завершён', cancelled: 'Отменён' };
  return <span className={`badge badge-${status}`}>{labels[status] || status}</span>;
}

export function Spinner() {
  return <div className="spinner" role="status">Загрузка…</div>;
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="error-box">
      ⚠ {message}{' '}
      {onRetry && <button className="btn btn-sm" onClick={onRetry}>Повторить</button>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

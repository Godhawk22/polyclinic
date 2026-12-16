import { useState } from 'react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox, Modal } from '../components/UI';
import { fmtMoney } from '../format';

function DiscountForm({ discount, onSaved, onClose }) {
  const d = discount || {};
  const [f, setF] = useState({ name: d.name || '', percent: d.percent ?? '', description: d.description || '' });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      const body = { ...f, percent: Number(f.percent) };
      if (discount) await api.put(`/discounts/${discount.discount_id}`, body);
      else await api.post('/discounts', body);
      onSaved();
    } catch (ex) { setErr(ex.message); } finally { setSaving(false); }
  };

  return (
    <Modal title={discount ? 'Редактирование скидки' : 'Новая скидка'} onClose={onClose}>
      {err && <ErrorBox message={err} />}
      <form onSubmit={submit} className="form-grid">
        <label className="span2">Название* <input value={f.name} onChange={set('name')} required /></label>
        <label>Размер, %* <input type="number" min="0" max="100" step="0.5" value={f.percent} onChange={set('percent')} required /></label>
        <label className="span2">Описание <input value={f.description} onChange={set('description')} /></label>
        <div className="form-actions span2">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function DiscountsPage() {
  const [editing, setEditing] = useState(undefined);
  const { data, error, loading, reload } = useApi('/discounts', []);

  const remove = async (d) => {
    if (!confirm(`Удалить скидку «${d.name}»? Она будет снята со всех пациентов.`)) return;
    try { await api.delete(`/discounts/${d.discount_id}`); reload(); }
    catch (e) { alert(e.message); }
  };

  return (
    <section>
      <div className="page-header">
        <h2>Скидки</h2>
        <button className="btn btn-primary" onClick={() => setEditing(null)}>+ Добавить скидку</button>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && (
        <table className="table">
          <thead>
            <tr><th>#</th><th>Название</th><th>Размер</th><th>Описание</th><th>Действия</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.discount_id}>
                <td>{d.discount_id}</td>
                <td>{d.name}</td>
                <td><b>{Number(d.percent)}%</b></td>
                <td>{d.description || '—'}</td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => setEditing(d)}>Изменить</button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(d)}>Удалить</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing !== undefined && (
        <DiscountForm discount={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); reload(); }} />
      )}
    </section>
  );
}

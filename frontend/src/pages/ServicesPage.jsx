import { useState } from 'react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox, Modal } from '../components/UI';
import { fmtMoney } from '../format';

function ServiceForm({ service, categories, onSaved, onClose }) {
  const s = service || {};
  const [f, setF] = useState({
    name: s.name || '', category: s.category || '', price: s.price ?? '',
    duration_min: s.duration_min ?? 30, is_active: s.is_active ?? true,
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      const body = { ...f, price: Number(f.price), duration_min: Number(f.duration_min) };
      if (service) await api.put(`/services/${service.service_id}`, body);
      else await api.post('/services', body);
      onSaved();
    } catch (ex) { setErr(ex.message); } finally { setSaving(false); }
  };

  return (
    <Modal title={service ? 'Редактирование услуги' : 'Новая услуга'} onClose={onClose}>
      {err && <ErrorBox message={err} />}
      <form onSubmit={submit} className="form-grid">
        <label className="span2">Наименование* <input value={f.name} onChange={set('name')} required /></label>
        <label>Категория*
          <input list="cats" value={f.category} onChange={set('category')} required />
          <datalist id="cats">{categories.map(c => <option key={c} value={c} />)}</datalist>
        </label>
        <label>Цена, ₽* <input type="number" min="0" step="0.01" value={f.price} onChange={set('price')} required /></label>
        <label>Длительность, мин <input type="number" min="5" value={f.duration_min} onChange={set('duration_min')} /></label>
        <label className="checkbox">
          <input type="checkbox" checked={!!f.is_active}
            onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Активна
        </label>
        <div className="form-actions span2">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ServicesPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState(undefined);
  const cats = useApi('/services/categories', []);
  const { data, error, loading, reload } =
    useApi(`/services?search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`,
      [search, category]);

  const remove = async (s) => {
    if (!confirm(`Удалить услугу «${s.name}»?`)) return;
    try { await api.delete(`/services/${s.service_id}`); reload(); }
    catch (e) { alert(e.message); }
  };

  return (
    <section>
      <div className="page-header">
        <h2>Услуги</h2>
        <button className="btn btn-primary" onClick={() => setEditing(null)}>+ Добавить услугу</button>
      </div>
      <div className="filters">
        <input className="search" placeholder="Поиск по названию…"
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Все категории</option>
          {(cats.data || []).map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && (
        <table className="table">
          <thead>
            <tr><th>#</th><th>Наименование</th><th>Категория</th><th>Цена</th>
                <th>Длит.</th><th>Статус</th><th>Действия</th></tr>
          </thead>
          <tbody>
            {data.map((s) => (
              <tr key={s.service_id} className={s.is_active ? '' : 'inactive-row'}>
                <td>{s.service_id}</td>
                <td>{s.name}</td>
                <td>{s.category}</td>
                <td>{fmtMoney(s.price)}</td>
                <td>{s.duration_min} мин</td>
                <td>{s.is_active ? '✅ активна' : '⛔ неактивна'}</td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => setEditing(s)}>Изменить</button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(s)}>Удалить</button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={7}>Ничего не найдено</td></tr>}
          </tbody>
        </table>
      )}
      {editing !== undefined && (
        <ServiceForm service={editing} categories={cats.data || []}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); reload(); cats.reload(); }} />
      )}
    </section>
  );
}

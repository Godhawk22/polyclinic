import { useState } from 'react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox, Modal, StatusBadge } from '../components/UI';
import { fmtMoney, fmtDate, STATUS_LABELS } from '../format';

function PatientForm({ patient, onSaved, onClose }) {
  const p = patient || {};
  const [f, setF] = useState({
    last_name: p.last_name || '', first_name: p.first_name || '',
    middle_name: p.middle_name || '', birth_date: (p.birth_date || '').slice(0, 10),
    phone: p.phone || '', email: p.email || '', address: p.address || '',
    insurance_policy: p.insurance_policy || '',
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      if (patient) await api.put(`/patients/${patient.patient_id}`, f);
      else await api.post('/patients', f);
      onSaved();
    } catch (ex) { setErr(ex.message); } finally { setSaving(false); }
  };

  return (
    <Modal title={patient ? 'Редактирование пациента' : 'Новый пациент'} onClose={onClose}>
      {err && <ErrorBox message={err} />}
      <form onSubmit={submit} className="form-grid">
        <label>Фамилия* <input value={f.last_name} onChange={set('last_name')} required /></label>
        <label>Имя* <input value={f.first_name} onChange={set('first_name')} required /></label>
        <label>Отчество <input value={f.middle_name} onChange={set('middle_name')} /></label>
        <label>Дата рождения* <input type="date" value={f.birth_date} onChange={set('birth_date')} required /></label>
        <label>Телефон* <input value={f.phone} onChange={set('phone')} required placeholder="+7-..." /></label>
        <label>Email <input type="email" value={f.email} onChange={set('email')} /></label>
        <label className="span2">Адрес <input value={f.address} onChange={set('address')} /></label>
        <label className="span2">Полис ОМС <input value={f.insurance_policy} onChange={set('insurance_policy')} /></label>
        <div className="form-actions span2">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" disabled={saving}>
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PatientDetail({ id, onClose, onChanged }) {
  const { data, error, loading, reload } = useApi(`/patients/${id}`, [id]);
  const allDiscounts = useApi('/discounts', []);
  const [err, setErr] = useState('');

  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const p = data;

  const addDiscount = async (discountId) => {
    if (!discountId) return;
    setErr('');
    try {
      await api.post(`/patients/${id}/discounts`, { discount_id: Number(discountId) });
      reload(); onChanged();
    } catch (e) { setErr(e.message); }
  };

  const removeDiscount = async (discountId) => {
    try {
      await api.delete(`/patients/${id}/discounts/${discountId}`);
      reload(); onChanged();
    } catch (e) { setErr(e.message); }
  };

  const assigned = new Set((p.discounts || []).map(d => d.discount_id));

  return (
    <Modal wide title={`${p.short_name} (ID ${p.patient_id})`} onClose={onClose}>
      {err && <ErrorBox message={err} />}
      <div className="detail-grid">
        <div><b>Дата рождения:</b> {fmtDate(p.birth_date).slice(0, 10)}</div>
        <div><b>Телефон:</b> {p.phone}</div>
        <div><b>Email:</b> {p.email || '—'}</div>
        <div><b>Полис:</b> {p.insurance_policy || '—'}</div>
        <div className="span2"><b>Адрес:</b> {p.address || '—'}</div>
      </div>

      <h4>Скидки пациента</h4>
      <div className="chips">
        {(p.discounts || []).map(d => (
          <span key={d.discount_id} className="chip">
            {d.name} — {Number(d.percent)}%
            <button onClick={() => removeDiscount(d.discount_id)} title="Убрать">✕</button>
          </span>
        ))}
        {!p.discounts?.length && <i>скидки не назначены</i>}
      </div>
      <select defaultValue="" onChange={(e) => { addDiscount(e.target.value); e.target.value = ''; }}>
        <option value="">+ Назначить скидку…</option>
        {(allDiscounts.data || []).filter(d => !assigned.has(d.discount_id))
          .map(d => <option key={d.discount_id} value={d.discount_id}>{d.name} ({Number(d.percent)}%)</option>)}
      </select>

      <h4>История приёмов</h4>
      <table className="table">
        <thead><tr><th>Дата</th><th>Врач</th><th>Статус</th><th>Диагноз</th><th>Сумма</th></tr></thead>
        <tbody>
          {p.visits.map(v => (
            <tr key={v.visit_id}>
              <td>{fmtDate(v.visit_date)}</td>
              <td>{v.doctor}</td>
              <td><StatusBadge status={v.status} /></td>
              <td>{v.diagnosis || '—'}</td>
              <td>{fmtMoney(v.total_amount)}</td>
            </tr>
          ))}
          {!p.visits.length && <tr><td colSpan={5}><i>Приёмов нет</i></td></tr>}
        </tbody>
      </table>
    </Modal>
  );
}

export default function PatientsPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = закрыто, null = новый
  const [viewing, setViewing] = useState(null);
  const { data, error, loading, reload } = useApi(`/patients?search=${encodeURIComponent(debounced)}`, [debounced]);

  // debounce поиска
  useState(() => {});
  const doSearch = (v) => {
    setSearch(v);
    clearTimeout(window.__t);
    window.__t = setTimeout(() => setDebounced(v), 400);
  };

  const remove = async (p) => {
    if (!confirm(`Удалить пациента ${p.short_name}? Связанные приёмы будут удалены.`)) return;
    try { await api.delete(`/patients/${p.patient_id}`); reload(); }
    catch (e) { alert(e.message); }
  };

  return (
    <section>
      <div className="page-header">
        <h2>Пациенты</h2>
        <button className="btn btn-primary" onClick={() => setEditing(null)}>+ Добавить пациента</button>
      </div>
      <input className="search" placeholder="Поиск по ФИО, телефону…"
        value={search} onChange={(e) => doSearch(e.target.value)} />
      <ErrorBox message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && (
        <table className="table">
          <thead>
            <tr><th>#</th><th>ФИО</th><th>Р.р.</th><th>Телефон</th><th>Скидки</th><th>Действия</th></tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.patient_id}>
                <td>{p.patient_id}</td>
                <td><button className="link" onClick={() => setViewing(p.patient_id)}>{p.short_name}</button></td>
                <td>{fmtDate(p.birth_date).slice(0, 10)}</td>
                <td>{p.phone}</td>
                <td>{p.discounts || '—'}</td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => setEditing(p)}>Изменить</button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(p)}>Удалить</button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={6}>Ничего не найдено</td></tr>}
          </tbody>
        </table>
      )}
      {editing !== undefined && (
        <PatientForm patient={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); reload(); }} />
      )}
      {viewing && <PatientDetail id={viewing} onClose={() => setViewing(null)} onChanged={reload} />}
    </section>
  );
}

import { useState } from 'react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox, Modal } from '../components/UI';

function DoctorForm({ doctor, specializations, onSaved, onClose }) {
  const d = doctor || {};
  const [f, setF] = useState({
    last_name: d.last_name || '', first_name: d.first_name || '',
    middle_name: d.middle_name || '',
    specialization_id: d.specialization_id || '',
    qualification: d.qualification || '', cabinet: d.cabinet || '',
    phone: d.phone || '', email: d.email || '',
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      if (doctor) await api.put(`/doctors/${doctor.doctor_id}`, f);
      else await api.post('/doctors', f);
      onSaved();
    } catch (ex) { setErr(ex.message); } finally { setSaving(false); }
  };

  return (
    <Modal title={doctor ? 'Редактирование врача' : 'Новый врач'} onClose={onClose}>
      {err && <ErrorBox message={err} />}
      <form onSubmit={submit} className="form-grid">
        <label>Фамилия* <input value={f.last_name} onChange={set('last_name')} required /></label>
        <label>Имя* <input value={f.first_name} onChange={set('first_name')} required /></label>
        <label>Отчество <input value={f.middle_name} onChange={set('middle_name')} /></label>
        <label>Специализация*
          <select value={f.specialization_id} onChange={set('specialization_id')} required>
            <option value="">— выберите —</option>
            {specializations.map(s => <option key={s.specialization_id} value={s.specialization_id}>{s.name}</option>)}
          </select>
        </label>
        <label>Квалификация <input value={f.qualification} onChange={set('qualification')} /></label>
        <label>Кабинет <input value={f.cabinet} onChange={set('cabinet')} /></label>
        <label>Телефон <input value={f.phone} onChange={set('phone')} /></label>
        <label>Email <input type="email" value={f.email} onChange={set('email')} /></label>
        <div className="form-actions span2">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function DoctorsPage() {
  const [search, setSearch] = useState('');
  const [spec, setSpec] = useState('');
  const [editing, setEditing] = useState(undefined);
  const specs = useApi('/specializations', []);
  const { data, error, loading, reload } =
    useApi(`/doctors?search=${encodeURIComponent(search)}&specialization_id=${spec}`, [search, spec]);

  const remove = async (d) => {
    if (!confirm(`Удалить врача ${d.last_name} ${d.first_name}?`)) return;
    try { await api.delete(`/doctors/${d.doctor_id}`); reload(); }
    catch (e) { alert(e.message); }
  };

  return (
    <section>
      <div className="page-header">
        <h2>Врачи</h2>
        <button className="btn btn-primary" onClick={() => setEditing(null)}>+ Добавить врача</button>
      </div>
      <div className="filters">
        <input className="search" placeholder="Поиск по ФИО / специализации…"
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={spec} onChange={(e) => setSpec(e.target.value)}>
          <option value="">Все специализации</option>
          {(specs.data || []).map(s => <option key={s.specialization_id} value={s.specialization_id}>{s.name}</option>)}
        </select>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {loading && <Spinner />}
      {data && (
        <table className="table">
          <thead>
            <tr><th>#</th><th>ФИО</th><th>Специализация</th><th>Квалификация</th>
                <th>Каб.</th><th>Приёмов</th><th>Действия</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.doctor_id}>
                <td>{d.doctor_id}</td>
                <td>{d.last_name} {d.first_name} {d.middle_name || ''}</td>
                <td>{d.specialization}</td>
                <td>{d.qualification || '—'}</td>
                <td>{d.cabinet || '—'}</td>
                <td>{d.visits_count}</td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => setEditing(d)}>Изменить</button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(d)}>Удалить</button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={7}>Ничего не найдено</td></tr>}
          </tbody>
        </table>
      )}
      {editing !== undefined && specs.data && (
        <DoctorForm doctor={editing} specializations={specs.data}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); reload(); }} />
      )}
    </section>
  );
}

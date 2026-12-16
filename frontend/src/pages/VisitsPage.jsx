import { useState, useMemo } from 'react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox, Modal, StatusBadge } from '../components/UI';
import { fmtMoney, fmtDate } from '../format';

const toLocalInput = (v) => {
  const d = new Date(v);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function VisitForm({ visit, patients, doctors, services, onSaved, onClose }) {
  const v = visit || {};
  const [f, setF] = useState({
    patient_id: v.patient_id || '', doctor_id: v.doctor_id || '',
    visit_date: v.visit_date ? toLocalInput(v.visit_date) : '',
    status: v.status || 'scheduled',
    diagnosis: v.diagnosis || '', prescription: v.prescription || '', notes: v.notes || '',
  });
  const [lines, setLines] = useState(v.services?.map(s => ({ service_id: s.service_id, quantity: s.quantity })) || []);
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const activeServices = useMemo(() => services.filter(s => s.is_active), [services]);

  const setLine = (i, key, val) => {
    const next = [...lines]; next[i] = { ...next[i], [key]: val };
    setLines(next); setPreview(null);
  };

  const previewPrice = async () => {
    setErr('');
    if (!f.patient_id) { setErr('Выберите пациента для расчёта скидки'); return; }
    try {
      const { data } = await api.post('/visits/preview-price', {
        patient_id: Number(f.patient_id),
        services: lines.map(l => ({ service_id: Number(l.service_id), quantity: Number(l.quantity) || 1 })),
      });
      setPreview(data);
    } catch (e) { setErr(e.message); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setErr('');
    try {
      const body = {
        ...f,
        patient_id: Number(f.patient_id), doctor_id: Number(f.doctor_id),
        services: lines.filter(l => l.service_id)
          .map(l => ({ service_id: Number(l.service_id), quantity: Number(l.quantity) || 1 })),
      };
      if (visit) await api.put(`/visits/${visit.visit_id}`, body);
      else await api.post('/visits', body);
      onSaved();
    } catch (ex) { setErr(ex.message); } finally { setSaving(false); }
  };

  return (
    <Modal wide title={visit ? `Приём №${visit.visit_id}` : 'Новый приём'} onClose={onClose}>
      {err && <ErrorBox message={err} />}
      <form onSubmit={submit} className="form-grid">
        <label>Пациент*
          <select value={f.patient_id} onChange={set('patient_id')} required>
            <option value="">— выберите —</option>
            {patients.map(p => <option key={p.patient_id} value={p.patient_id}>{p.short_name}</option>)}
          </select>
        </label>
        <label>Врач*
          <select value={f.doctor_id} onChange={set('doctor_id')} required>
            <option value="">— выберите —</option>
            {doctors.map(d => <option key={d.doctor_id} value={d.doctor_id}>{d.last_name} {d.first_name} ({d.specialization})</option>)}
          </select>
        </label>
        <label>Дата и время приёма*
          <input type="datetime-local" value={f.visit_date} onChange={set('visit_date')} required />
        </label>
        <label>Статус
          <select value={f.status} onChange={set('status')}>
            <option value="scheduled">Запланирован</option>
            <option value="completed">Завершён</option>
            <option value="cancelled">Отменён</option>
          </select>
        </label>
        <label className="span2">Диагноз <input value={f.diagnosis} onChange={set('diagnosis')} /></label>
        <label className="span2">Назначения <input value={f.prescription} onChange={set('prescription')} /></label>
        <label className="span2">Примечания <input value={f.notes} onChange={set('notes')} /></label>

        <div className="span2">
          <h4>Оказанные услуги</h4>
          {lines.map((l, i) => (
            <div key={i} className="line-row">
              <select value={l.service_id || ''} onChange={(e) => setLine(i, 'service_id', e.target.value)}>
                <option value="">— услуга —</option>
                {activeServices.map(s => (
                  <option key={s.service_id} value={s.service_id}>
                    {s.name} · {fmtMoney(s.price)}
                  </option>
                ))}
              </select>
              <input type="number" min="1" style={{ width: 70 }}
                value={l.quantity} onChange={(e) => setLine(i, 'quantity', e.target.value)} />
              <button type="button" className="btn btn-sm btn-danger"
                onClick={() => { setLines(lines.filter((_, j) => j !== i)); setPreview(null); }}>✕</button>
            </div>
          ))}
          <button type="button" className="btn btn-sm" onClick={() => setLines([...lines, { quantity: 1 }])}>
            + Строка услуги
          </button>
          {!!lines.length && (
            <button type="button" className="btn btn-sm" onClick={previewPrice}>Рассчитать со скидкой</button>
          )}
          {preview && (
            <div className="preview">
              Сумма: <b>{fmtMoney(preview.gross)}</b> · Скидка: <b>−{fmtMoney(preview.discountAmount)}</b> ·
              Итого: <b>{fmtMoney(preview.total)}</b>
            </div>
          )}
        </div>

        <div className="form-actions span2">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function VisitsPage() {
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [editing, setEditing] = useState(undefined);
  const patients = useApi('/patients', []);
  const doctors = useApi('/doctors', []);
  const services = useApi('/services', []);

  const qs = useMemo(() => {
    const q = new URLSearchParams();
    if (status) q.set('status', status);
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    return q.toString();
  }, [status, from, to]);

  const { data, error, loading, reload } = useApi(`/visits?${qs}`, [qs]);

  const remove = async (v) => {
    if (!confirm(`Удалить приём №${v.visit_id}?`)) return;
    try { await api.delete(`/visits/${v.visit_id}`); reload(); }
    catch (e) { alert(e.message); }
  };

  const ready = patients.data && doctors.data && services.data;

  return (
    <section>
      <div className="page-header">
        <h2>Приёмы</h2>
        <button className="btn btn-primary" onClick={() => setEditing(null)} disabled={!ready}>
          + Записать на приём
        </button>
      </div>
      <div className="filters">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Все статусы</option>
          <option value="scheduled">Запланирован</option>
          <option value="completed">Завершён</option>
          <option value="cancelled">Отменён</option>
        </select>
        <label className="filter-date">с <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="filter-date">по <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {(loading || !ready) && <Spinner />}
      {data && ready && (
        <table className="table">
          <thead>
            <tr><th>#</th><th>Дата</th><th>Пациент</th><th>Врач</th><th>Специализация</th>
                <th>Статус</th><th>Услуги</th><th>Скидка</th><th>Итого</th><th></th></tr>
          </thead>
          <tbody>
            {data.map((v) => (
              <tr key={v.visit_id}>
                <td>{v.visit_id}</td>
                <td>{fmtDate(v.visit_date)}</td>
                <td>{v.patient_name}</td>
                <td>{v.doctor_name}</td>
                <td>{v.specialization}</td>
                <td><StatusBadge status={v.status} /></td>
                <td className="small">{v.services_list || '—'}</td>
                <td>{fmtMoney(v.discount_amount)}</td>
                <td><b>{fmtMoney(v.total_amount)}</b></td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => setEditing(v)}>Изменить</button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(v)}>Удалить</button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={10}>Приёмов не найдено</td></tr>}
          </tbody>
        </table>
      )}
      {editing !== undefined && ready && (
        <VisitForm visit={editing} patients={patients.data} doctors={doctors.data}
          services={services.data}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); reload(); }} />
      )}
    </section>
  );
}

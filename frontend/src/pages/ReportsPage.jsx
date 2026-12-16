import { useMemo, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox } from '../components/UI';
import { fmtMoney, fmtDate } from '../format';

export default function ReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const revenue = useApi('/reports/specialization-revenue', []);

  const qs = useMemo(() => {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    return q.toString();
  }, [from, to]);
  const report = useApi(`/reports/visits-report?${qs}`, [qs]);

  const rows = report.data || [];
  // Группировка строк visits_report по приёму
  const visits = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (!map.has(r.visit_id)) {
        map.set(r.visit_id, { ...r, lines: [] });
      }
      if (r.service) map.get(r.visit_id).lines.push(r);
    }
    return [...map.values()];
  }, [rows]);

  const totalRevenue = visits.reduce((s, v) => s + Number(v.total_amount || 0), 0);
  const maxRevenue = Math.max(1, ...(revenue.data || []).map(r => Number(r.revenue)));

  const exportCsv = () => {
    const header = ['visit_id', 'patient', 'doctor', 'specialization', 'visit_date',
      'status', 'service', 'quantity', 'price', 'line_total', 'discount_amount', 'total_amount'];
    const csv = [header.join(';'),
      ...rows.map(r => header.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(';'))]
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'visits_report.csv';
    a.click();
  };

  return (
    <section>
      <h2>Отчёты</h2>

      <div className="card">
        <h3>💰 Выручка по специализациям <span className="muted">(v_specialization_revenue)</span></h3>
        <ErrorBox message={revenue.error} onRetry={revenue.reload} />
        {revenue.loading && <Spinner />}
        {revenue.data && (
          <table className="table">
            <thead><tr><th>Специализация</th><th>Приёмов</th><th>Выручка</th><th style={{ width: '40%' }} /></tr></thead>
            <tbody>
              {revenue.data.map(r => (
                <tr key={r.specialization_id}>
                  <td>{r.specialization}</td>
                  <td>{r.visits_count}</td>
                  <td>{fmtMoney(r.revenue)}</td>
                  <td>
                    <div className="bar" style={{ width: `${(Number(r.revenue) / maxRevenue) * 100}%` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>📋 Отчёт по приёмам <span className="muted">(visits_report)</span></h3>
        <div className="filters">
          <label className="filter-date">с <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="filter-date">по <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className="btn btn-sm" onClick={exportCsv} disabled={!rows.length}>⬇ Экспорт CSV</button>
          <span className="muted">Итого за период: <b>{fmtMoney(totalRevenue)}</b></span>
        </div>
        <ErrorBox message={report.error} onRetry={report.reload} />
        {report.loading && <Spinner />}
        {report.data && (
          <table className="table">
            <thead>
              <tr><th>#</th><th>Дата</th><th>Пациент</th><th>Врач</th><th>Услуги</th>
                  <th>Скидка</th><th>Итого</th></tr>
            </thead>
            <tbody>
              {visits.map(v => (
                <tr key={v.visit_id}>
                  <td>{v.visit_id}</td>
                  <td>{fmtDate(v.visit_date)}</td>
                  <td>{v.patient}</td>
                  <td>{v.doctor}<br /><span className="muted small">{v.specialization}</span></td>
                  <td className="small">
                    {v.lines.map((l, i) => (
                      <div key={i}>{l.service} ×{l.quantity} = {fmtMoney(l.line_total)}</div>
                    )) || '—'}
                  </td>
                  <td>{fmtMoney(v.discount_amount)}</td>
                  <td><b>{fmtMoney(v.total_amount)}</b></td>
                </tr>
              ))}
              {!visits.length && <tr><td colSpan={7}>Нет данных за выбранный период</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

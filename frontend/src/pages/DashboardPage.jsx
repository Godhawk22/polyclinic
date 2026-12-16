import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { Spinner, ErrorBox, StatusBadge } from '../components/UI';
import { fmtMoney, fmtDate } from '../format';

export default function DashboardPage() {
  const stats = useApi('/reports/stats', []);
  const upcoming = useApi('/visits?status=scheduled', []);

  const cards = stats.data && [
    { label: 'Пациентов', value: stats.data.patients_count, to: '/patients' },
    { label: 'Врачей', value: stats.data.doctors_count, to: '/doctors' },
    { label: 'Активных услуг', value: stats.data.services_count, to: '/services' },
    { label: 'Запланировано приёмов', value: stats.data.scheduled_count, to: '/visits' },
    { label: 'Завершённых приёмов', value: stats.data.completed_count, to: '/visits' },
    { label: 'Общая выручка', value: fmtMoney(stats.data.revenue_total), to: '/reports' },
  ];

  return (
    <section>
      <h2>Панель управления поликлиникой</h2>
      <ErrorBox message={stats.error} onRetry={stats.reload} />
      {stats.loading && <Spinner />}
      {cards && (
        <div className="cards">
          {cards.map(c => (
            <Link key={c.label} to={c.to} className="stat-card">
              <div className="stat-value">{c.value}</div>
              <div className="stat-label">{c.label}</div>
            </Link>
          ))}
        </div>
      )}

      <div className="two-col">
        <div className="card">
          <h3>📅 Ближайшие запланированные приёмы</h3>
          <ErrorBox message={upcoming.error} onRetry={upcoming.reload} />
          {upcoming.loading && <Spinner />}
          {upcoming.data && (
            <table className="table">
              <thead><tr><th>Дата</th><th>Пациент</th><th>Врач</th><th>Статус</th></tr></thead>
              <tbody>
                {upcoming.data.slice(0, 10).map(v => (
                  <tr key={v.visit_id}>
                    <td>{fmtDate(v.visit_date)}</td>
                    <td>{v.patient_name}</td>
                    <td>{v.doctor_name} <span className="muted small">({v.specialization})</span></td>
                    <td><StatusBadge status={v.status} /></td>
                  </tr>
                ))}
                {!upcoming.data.length && <tr><td colSpan={4}>Нет запланированных приёмов</td></tr>}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h3>🏆 Топ услуг по выручке</h3>
          {stats.data && (
            <table className="table">
              <thead><tr><th>Услуга</th><th>Кол-во</th><th>Сумма</th></tr></thead>
              <tbody>
                {stats.data.topServices.map((s, i) => (
                  <tr key={i}>
                    <td>{s.name}</td>
                    <td>{Number(s.qty)}</td>
                    <td>{fmtMoney(s.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import api from '../api/client';

// Универсальная загрузка данных из REST API
export function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = () => {
    setLoading(true);
    setError('');
    api.get(path)
      .then((r) => setData(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  };

  useEffect(reload, deps);
  return { data, error, loading, reload };
}

import { useCallback, useEffect, useState } from 'react';
import { clearApiReads } from './api.js';

export default function useRemote(load, onExpired) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => {
    clearApiReads();
    setRevision((value) => value + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError('');
    load(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        setData(null);
        if (failure.sessionExpired) onExpired();
        else setError(failure.message || 'Não foi possível consultar os dados.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [load, onExpired, revision]);
  return { data, busy, error, reload };
}

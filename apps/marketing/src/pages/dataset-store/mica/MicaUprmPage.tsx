import { Navigate } from 'react-router-dom';
import { loadMe } from '../../../lib/mica/store';
import { writeSessionCookie } from '../../../lib/production/session';

/** Preview UPRM hands off to production /dataset-store/uprm. Data then loads from Postgres. */
export default function MicaUprmPage() {
  const me = loadMe();
  const code = me?.code;
  if (code) {
    writeSessionCookie({
      role: 'contributor',
      code,
      displayName: me?.identity?.displayName || '',
    });
  }
  const q = new URLSearchParams({ role: 'contributor' });
  if (code) q.set('user', code);
  return <Navigate to={`/dataset-store/uprm?${q.toString()}`} replace />;
}

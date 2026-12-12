import { Navigate } from 'react-router-dom';
import { loadBuyer } from '../../../lib/mica-b/store';
import { writeSessionCookie } from '../../../lib/production/session';

/** Buyer UPRM preview hands off to production /dataset-store/uprm?role=buyer. Data then loads from Postgres. */
export default function MicaBUprmPage() {
  const me = loadBuyer();
  const code = me?.code;
  if (code) {
    writeSessionCookie({
      role: 'buyer',
      code,
      displayName: me?.company?.contactName || me?.company?.legalName || '',
    });
  }
  const q = new URLSearchParams({ role: 'buyer' });
  if (code) q.set('user', code);
  return <Navigate to={`/dataset-store/uprm?${q.toString()}`} replace />;
}

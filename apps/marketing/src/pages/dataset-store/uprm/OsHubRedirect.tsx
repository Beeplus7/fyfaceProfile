import { Navigate, useSearchParams } from 'react-router-dom';

export default function OsHubRedirect({ n }: { n: '01' | '02' | '03' }) {
  const [sp] = useSearchParams();
  const q = sp.toString();
  const suffix = q ? `?${q}` : '';
  const role = sp.get('role') === 'buyer' ? 'buyer' : 'contributor';
  if (role === 'buyer') {
    if (n === '02') return <Navigate to={`/dataset-store/buyers/onboarding${suffix}`} replace />;
    return <Navigate to={`/dataset-store/buyers/passport${suffix}`} replace />;
  }
  if (n === '02') return <Navigate to={`/dataset-store/contributors/onboarding${suffix}`} replace />;
  return <Navigate to={`/dataset-store/contributors/passport${suffix}`} replace />;
}

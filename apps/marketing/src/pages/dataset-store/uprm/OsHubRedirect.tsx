import { Navigate, useSearchParams } from 'react-router-dom';

export default function OsHubRedirect({ n }: { n: '01' | '02' | '03' }) {
  const [sp] = useSearchParams();
  const role = sp.get('role') === 'buyer' ? 'buyer' : 'contributor';
  if (role === 'buyer') {
    if (n === '02') return <Navigate to="/dataset-store/buyers/onboarding" replace />;
    return <Navigate to="/dataset-store/buyers/passport" replace />;
  }
  if (n === '02') return <Navigate to="/dataset-store/contributors/onboarding" replace />;
  return <Navigate to="/dataset-store/contributors/passport" replace />;
}

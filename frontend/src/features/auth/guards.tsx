import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/ui';
import { useAuth } from './AuthContext';

export function RequireAuth() {
  const { status, signedOut } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'anonymous') {
    // 첫 화면으로 들어온 손님에게는 서비스 소개를, 깊은 링크로 들어온 경우에는 바로 로그인 화면을 보여 준다.
    if (location.pathname === '/' && !location.search) return <Navigate to="/intro" replace />;
    // 같은 기기에서 다른 사람이 이어서 로그인할 수 있으므로, 직접 로그아웃했으면 보던 주소를 넘기지 않는다.
    if (signedOut) return <Navigate to="/login" replace />;
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

export function GuestOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <Loading />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}

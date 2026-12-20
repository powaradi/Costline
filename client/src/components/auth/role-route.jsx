import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/auth-context';
import { Button, Card } from '../ui';
import { AuthSessionState } from './protected-route';

export function RoleRoute({ roles = ['admin'], children }) {
  const { user, isLoading, isError, error, refetchUser } = useAuth();
  const location = useLocation();

  if (isLoading || isError) {
    return (
      <AuthSessionState
        isLoading={isLoading}
        isError={isError}
        error={error}
        onRetry={refetchUser}
      />
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!roles.includes(user.role)) {
    return (
      <div role="alert" className="max-w-2xl">
        <Card title="403 FORBIDDEN" headerVariant="accent" headerMeta="ADMIN ONLY">
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="h-6 w-6 text-danger shrink-0 mt-0.5"
                strokeWidth={2}
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
              />
              <div>
                <h1 className="font-display font-black uppercase text-lg text-text">
                  Admin access required
                </h1>
                <p className="font-body text-base text-text/85 mt-1">
                  Your account role ({user.role}) does not have permission to access this page.
                </p>
              </div>
            </div>
            <div>
              <Link to="/app/overview">
                <Button variant="primary">Back to Overview</Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return children || <Outlet />;
}

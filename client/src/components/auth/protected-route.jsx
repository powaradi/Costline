import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/auth-context';
import { Button, PageSkeleton } from '../ui';
import { ChangePasswordModal } from './change-password-modal';

export function AuthSessionState({ isLoading, isError, error, onRetry }) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading workspace session"
        className="min-h-screen bg-bg text-text p-6 md:p-10"
      >
        <div className="max-w-6xl mx-auto">
          <PageSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-bg text-text flex items-center justify-center p-6">
        <div
          role="alert"
          className="max-w-xl w-full bg-surface border-[3px] border-danger shadow-hard p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="h-6 w-6 text-danger shrink-0 mt-0.5"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-display font-black uppercase text-lg text-text">
                Failed to load session
              </h1>
              <p className="font-body text-base text-text/80">
                {error?.message || 'Unable to verify your workspace session.'}
              </p>
            </div>
          </div>
          <Button variant="primary" onClick={() => onRetry?.()}>
            <RefreshCw
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span>Retry</span>
          </Button>
        </div>
      </div>
    );
  }

  return null;
}

export function ProtectedRoute({ children }) {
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

  if (user.mustChangePassword) {
    return <ChangePasswordModal open mandatory />;
  }

  return children || <Outlet />;
}

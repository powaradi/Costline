import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { apiClient, ApiError } from '../src/api/client';
import { ProtectedRoute } from '../src/components/auth/protected-route';
import { RoleRoute } from '../src/components/auth/role-route';
import { AppShell } from '../src/components/layout/app-shell';
import { ToastProvider } from '../src/components/ui';
import { AuthProvider } from '../src/features/auth/auth-context';
import { ThemeProvider } from '../src/hooks/use-theme';
import { MockStoreProvider } from '../src/mocks/mock-data';
import { LoginPage } from '../src/pages/login-page';
import { RegisterPage } from '../src/pages/register-page';

function renderWithAuth({ initialEntries = ['/login'] } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MockStoreProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <AuthProvider>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route element={<ProtectedRoute />}>
                    <Route path="/app" element={<AppShell />}>
                      <Route path="overview" element={<div>Overview Screen</div>} />
                      <Route element={<RoleRoute roles={['admin']} />}>
                        <Route path="team" element={<div>Team Admin Screen</div>} />
                      </Route>
                    </Route>
                  </Route>
                </Routes>
              </AuthProvider>
            </MemoryRouter>
          </MockStoreProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('TASK C1: Real Auth Integration & Route Guards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('A5-01 gates direct workspace navigation until rotation and allows sign-out', async () => {
    const user = userEvent.setup();
    const member = { role: 'member', mustChangePassword: true };
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { user: member } } });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: {} } });
    renderWithAuth({ initialEntries: ['/app/overview'] });
    const dialog = await screen.findByRole('dialog', { name: /change password/i });
    expect(screen.queryByText('Overview Screen')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel|close modal/i })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(dialog).toBeVisible();
    expect(get.mock.calls.every(([url]) => url === '/auth/me')).toBe(true);
    await user.click(within(dialog).getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/auth/logout', expect.anything(), expect.anything());
  });

  it('A5-01 keeps the mandatory dialog on error and returns to login after rotation', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { data: { user: { role: 'member', mustChangePassword: true } } },
    });
    vi.spyOn(apiClient, 'post')
      .mockRejectedValueOnce(new ApiError({
        status: 400, code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect',
      }))
      .mockResolvedValueOnce({ data: { data: {} } });
    renderWithAuth({ initialEntries: ['/app/team'] });
    const dialog = within(await screen.findByRole('dialog', { name: /change password/i }));
    const current = dialog.getByLabelText(/^Current Password/i);
    await user.type(current, 'WrongTest123');
    await user.type(dialog.getByLabelText(/^New Password/i), 'ChangedTest456');
    await user.type(dialog.getByLabelText(/^Confirm New Password/i), 'ChangedTest456');
    const submit = dialog.getByRole('button', { name: /^change password$/i });
    await user.click(submit);
    expect(await dialog.findByText(/current password is incorrect/i)).toBeInTheDocument();
    await user.clear(current);
    await user.type(current, 'CurrentTest123');
    await user.click(submit);
    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument();
  });

  it('validates login fields client-side before calling POST /auth/login', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Authentication required' })
    );
    const postSpy = vi.spyOn(apiClient, 'post');

    renderWithAuth({ initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/Work Email/i), 'invalid-email');
    await user.click(screen.getByRole('button', { name: /Log in/i }));

    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Password is required/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('maps server 422 validation errors to fields and shows 401 errors in alert banner', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Authentication required' })
    );
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(
        new ApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: [
            { path: 'email', message: 'Server says email format invalid' },
            { path: 'password', message: 'Server says password rejected' },
          ],
        })
      )
      .mockRejectedValueOnce(
        new ApiError({
          status: 401,
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        })
      );

    renderWithAuth({ initialEntries: ['/login'] });

    const emailInput = screen.getByLabelText(/Work Email/i);
    const passwordInput = screen.getByLabelText(/Password/i);

    await user.type(emailInput, 'asha@acme.in');
    await user.type(passwordInput, 'Password1');
    await user.click(screen.getByRole('button', { name: /Log in/i }));

    expect(await screen.findByText(/Server says email format invalid/i)).toBeInTheDocument();
    expect(screen.getByText(/Server says password rejected/i)).toBeInTheDocument();
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');

    // Second submit triggers 401 alert banner
    await user.click(screen.getByRole('button', { name: /Log in/i }));
    expect(await screen.findByText(/Invalid email or password/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith(
      '/auth/login',
      { email: 'asha@acme.in', password: 'Password1' },
      expect.any(Object)
    );
  });

  it('redirects unauthenticated users from ProtectedRoute to /login and shows loading/error states', async () => {
    const user = userEvent.setup();
    let rejectFirst;
    const pendingPromise = new Promise((_, reject) => {
      rejectFirst = reject;
    });

    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockReturnValueOnce(pendingPromise)
      .mockRejectedValueOnce(
        new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Authentication required' })
      );

    renderWithAuth({ initialEntries: ['/app/overview'] });

    // Loading skeleton shown while GET /auth/me is pending
    expect(screen.getByRole('status', { name: /Loading workspace session/i })).toBeInTheDocument();

    // Non-401 error displays retry state
    rejectFirst(new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Server down' }));
    expect(await screen.findByText(/Failed to load session/i)).toBeInTheDocument();
    expect(screen.getByText(/Server down/i)).toBeInTheDocument();

    // Retry resolves 401 -> redirects to /login
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByRole('heading', { name: /LOG IN/i })).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/auth/me', expect.any(Object));
  });

  it('renders workspace/user info, enforces admin vs member RoleRoute, and logs out', async () => {
    const user = userEvent.setup();
    const memberUser = {
      id: 'usr-2',
      name: 'Rohan Mehta',
      email: 'rohan@acme.in',
      role: 'member',
      workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
    };

    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { user: memberUser } } });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: { message: 'ok' } } });

    renderWithAuth({ initialEntries: ['/app/team'] });

    // Member is blocked on admin-only /app/team
    expect(await screen.findByText(/Admin access required/i)).toBeInTheDocument();
    // Workspace name comes from real user and Team link is hidden for member
    expect(screen.getAllByText('Acme Real').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /^Team$/i })).not.toBeInTheDocument();

    // Account menu shows real member details & Sign out calls POST /auth/logout
    await user.click(screen.getByRole('button', { name: /Account menu \(Rohan Mehta\)/i }));
    expect(screen.getByText('rohan@acme.in')).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: /Sign out/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/logout', {}, expect.any(Object));
      expect(screen.getByRole('heading', { name: /LOG IN/i })).toBeInTheDocument();
    });
  });

  it('shows Team navigation and allows /app/team for admin, and maps Register 422 / 409 errors', async () => {
    const user = userEvent.setup();
    const adminUser = {
      id: 'usr-1',
      name: 'Asha Rao',
      email: 'asha@acme.in',
      role: 'admin',
      workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
    };

    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { user: adminUser } } });

    const { unmount } = renderWithAuth({ initialEntries: ['/app/team'] });
    expect(await screen.findByText('Team Admin Screen')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Team$/i })).toBeInTheDocument();
    unmount();

    // Register form maps 422 details and shows 409 CONFLICT in alert
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Authentication required' })
    );
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(
        new ApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: [{ path: 'workspaceName', message: 'Workspace name invalid on server' }],
        })
      )
      .mockRejectedValueOnce(
        new ApiError({
          status: 409,
          code: 'CONFLICT',
          message: 'Email is already registered',
        })
      );

    renderWithAuth({ initialEntries: ['/register'] });
    await user.type(screen.getByLabelText(/Full Name/i), 'Asha Rao');
    await user.type(screen.getByLabelText(/Workspace Name/i), 'Acme Cloud');
    await user.type(screen.getByLabelText(/Work Email/i), 'asha@acme.in');
    await user.type(screen.getByLabelText(/Password/i), 'Password1');
    await user.click(screen.getByRole('button', { name: /Create workspace/i }));

    expect(await screen.findByText(/Workspace name invalid on server/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Create workspace/i }));
    expect(await screen.findByText(/Email is already registered/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith(
      '/auth/register',
      {
        name: 'Asha Rao',
        workspaceName: 'Acme Cloud',
        email: 'asha@acme.in',
        password: 'Password1',
      },
      expect.any(Object)
    );
  });

  it('logs in cleanly, preserves query params on redirect, and clears user + redirects on 401 interceptor', async () => {
    const user = userEvent.setup();
    const adminUser = {
      id: 'usr-1',
      name: 'Asha Rao',
      email: 'asha@acme.in',
      role: 'admin',
      workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
    };

    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Authentication required' })
    );
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: { user: adminUser } } });

    renderWithAuth({
      initialEntries: [
        {
          pathname: '/login',
          state: { from: { pathname: '/app/overview', search: '?month=2026-12' } },
        },
      ],
    });

    await user.type(screen.getByLabelText(/Work Email/i), 'asha@acme.in');
    await user.type(screen.getByLabelText(/Password/i), 'Password1');
    await user.click(screen.getByRole('button', { name: /Log in/i }));

    expect(await screen.findByText('Overview Screen')).toBeInTheDocument();

    // Simulate a downstream API call returning 401 through the real Axios response rejection handler
    const rejectHandler = apiClient.interceptors.response.handlers[0].rejected;
    await act(async () => {
      await expect(
        rejectHandler({
          response: {
            status: 401,
            data: { error: { code: 'UNAUTHORIZED', message: 'Session expired' } },
          },
          config: {},
        })
      ).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    });

    expect(await screen.findByRole('heading', { name: /LOG IN/i })).toBeInTheDocument();
  });

  it('shows Change password menu item for admin and member, validates mismatch, maps 400 error to field, and redirects on success', async () => {
    const user = userEvent.setup();
    const adminUser = {
      id: 'usr-1',
      name: 'Asha Rao',
      email: 'asha@acme.in',
      role: 'admin',
      workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
    };
    const memberUser = {
      id: 'usr-2',
      name: 'Rohan Mehta',
      email: 'rohan@acme.in',
      role: 'member',
      workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
    };

    // Admin sees Change password menu item
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: adminUser } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    const { unmount } = renderWithAuth({ initialEntries: ['/app/overview'] });
    await user.click(await screen.findByRole('button', { name: /Account menu \(Asha Rao\)/i }));
    expect(screen.getByRole('menuitem', { name: /Change password/i })).toBeInTheDocument();
    unmount();

    // Member opens Change password, tests mismatch, 400 INVALID_CURRENT_PASSWORD without logout, then success redirect
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: memberUser } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(
        new ApiError({
          status: 400,
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Current password is incorrect',
        })
      )
      .mockResolvedValueOnce({
        data: { data: { message: 'Password changed. Please log in again.' } },
      });

    renderWithAuth({ initialEntries: ['/app/overview'] });
    await user.click(await screen.findByRole('button', { name: /Account menu \(Rohan Mehta\)/i }));
    await user.click(screen.getByRole('menuitem', { name: /Change password/i }));

    const dialog = await screen.findByRole('dialog', { name: /Change Password/i });
    const currentInput = within(dialog).getByLabelText(/^Current Password/i);
    const newInput = within(dialog).getByLabelText(/^New Password/i);
    const confirmInput = within(dialog).getByLabelText(/^Confirm New Password/i);

    // Mismatch error blocks submit
    await user.type(currentInput, 'TempPass1');
    await user.type(newInput, 'NewPass22');
    await user.type(confirmInput, 'DifferentPass9');
    await user.click(within(dialog).getByRole('button', { name: /^Change password$/i }));
    expect(await within(dialog).findByText(/do not match/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Wrong current password (400) shows as field error and does NOT log user out
    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewPass22');
    await user.click(within(dialog).getByRole('button', { name: /^Change password$/i }));
    expect(await within(dialog).findByText(/Current password is incorrect/i)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /Change Password/i })).toBeInTheDocument();

    // Valid change succeeds, shows toast & redirects to /login with re-login message
    await user.clear(currentInput);
    await user.type(currentInput, 'CorrectTemp1');
    await user.click(within(dialog).getByRole('button', { name: /^Change password$/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenLastCalledWith('/auth/change-password', {
        currentPassword: 'CorrectTemp1',
        newPassword: 'NewPass22',
      });
      expect(screen.getByRole('heading', { name: /LOG IN/i })).toBeInTheDocument();
    });
    expect(
      screen.getAllByText('Password changed. Please log in again.').length
    ).toBeGreaterThanOrEqual(1);
  });
});

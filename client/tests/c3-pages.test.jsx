import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { apiClient, ApiError } from '../src/api/client';
import { AppShell } from '../src/components/layout/app-shell';
import { ToastProvider } from '../src/components/ui';
import { AuthProvider } from '../src/features/auth/auth-context';
import { ThemeProvider } from '../src/hooks/use-theme';
import { MockStoreProvider } from '../src/mocks/mock-data';
import { AlertsPage } from '../src/pages/alerts-page';
import { BudgetsPage } from '../src/pages/budgets-page';
import { OverviewPage } from '../src/pages/overview-page';
import { ReportsPage } from '../src/pages/reports-page';
import { SavingsPage } from '../src/pages/savings-page';
import { SettingsPage } from '../src/pages/settings-page';
import { TeamPage } from '../src/pages/team-page';

function renderAppRoute(initialEntry) {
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
            <MemoryRouter initialEntries={[initialEntry]}>
              <AuthProvider>
                <Routes>
                  <Route path="/app" element={<AppShell />}>
                    <Route path="overview" element={<OverviewPage />} />
                    <Route path="budgets" element={<BudgetsPage />} />
                    <Route path="alerts" element={<AlertsPage />} />
                    <Route path="savings" element={<SavingsPage />} />
                    <Route path="reports" element={<ReportsPage />} />
                    <Route path="team" element={<TeamPage />} />
                    <Route path="settings" element={<SettingsPage />} />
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

const ADMIN_USER = {
  id: 'usr-1',
  name: 'Asha Rao',
  email: 'asha@acme.in',
  role: 'admin',
  workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
};

const MEMBER_USER = {
  id: 'usr-2',
  name: 'Rohan Mehta',
  email: 'rohan@acme.in',
  role: 'member',
  workspace: { id: 'ws-1', name: 'Acme Real', currency: 'INR' },
};

describe('TASK C3: Remaining Pages API Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Overview from mocked analytics & alerts API responses and switches breakdown dimension', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 2 } } });
      if (url === '/analytics/summary') {
        return Promise.resolve({
          data: {
            data: {
              month: '2026-12',
              monthToDate: 45200.5,
              previousMonthSamePeriod: 38900,
              changePercent: 16.2,
              forecast: 73748.18,
              totalBudget: 60000,
              burnPercent: 75.33,
              topProject: { id: 'p1', name: 'web-app', amount: 22500 },
            },
          },
        });
      }
      if (url === '/analytics/trend') {
        return Promise.resolve({
          data: {
            data: {
              monthly: [
                { month: '2026-11', totalAmount: 38900 },
                { month: '2026-12', totalAmount: 45200.5 },
              ],
              daily: [{ date: '2026-12-01', totalAmount: 1450.5 }],
            },
          },
        });
      }
      if (url === '/analytics/breakdown') {
        if (config?.params?.by === 'service') {
          return Promise.resolve({
            data: { data: [{ key: 'EC2', label: 'EC2', totalAmount: 28000, percent: 61.9 }] },
          });
        }
        return Promise.resolve({
          data: {
            data: [
              { key: 'AWS', label: 'AWS', totalAmount: 30000, percent: 66.37 },
              { key: 'GCP', label: 'GCP', totalAmount: 15200.5, percent: 33.63 },
            ],
          },
        });
      }
      if (url === '/analytics/top-drivers') {
        return Promise.resolve({
          data: {
            data: [
              {
                provider: 'AWS',
                service: 'RDS',
                project: { id: 'p1', name: 'web-app' },
                totalAmount: 18500,
                previousAmount: 16000,
                changePercent: 15.63,
              },
            ],
          },
        });
      }
      if (url === '/alerts') {
        return Promise.resolve({
          data: {
            data: [
              {
                id: 'alt-1',
                project: { id: 'p1', name: 'web-app' },
                type: 'spike',
                severity: 'critical',
                message: 'RDS spike detected',
                month: '2026-12',
                day: '2026-12-10',
                status: 'open',
              },
            ],
            meta: { total: 2, page: 1, limit: 5, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderAppRoute('/app/overview');

    expect(await screen.findByText('₹45,200.50')).toBeInTheDocument();
    expect(screen.getByText('₹73,748.18')).toBeInTheDocument();
    expect(screen.getByText('75.3%')).toBeInTheDocument();
    expect(screen.getByText('RDS spike detected')).toBeInTheDocument();
    expect(screen.getByText('₹18,500.00')).toBeInTheDocument();
    expect(screen.getAllByText('AWS').length).toBeGreaterThanOrEqual(1);

    // Switch breakdown tab -> Service triggers breakdown?by=service
    await user.click(screen.getByRole('tab', { name: 'Service' }));
    expect(await screen.findByText('EC2')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith(
      '/analytics/breakdown',
      expect.objectContaining({ params: expect.objectContaining({ by: 'service' }) })
    );
  });

  it('acknowledges an open alert on AlertsPage and refreshes open badge count', async () => {
    const user = userEvent.setup();
    let acknowledged = false;

    vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/alerts/count') {
        return Promise.resolve({ data: { data: { count: acknowledged ? 0 : 1 } } });
      }
      if (url === '/alerts') {
        const status = config?.params?.status;
        if (status === 'open') {
          const items = acknowledged
            ? []
            : [
                {
                  id: 'alt-1',
                  project: { id: 'p1', name: 'web-app' },
                  type: 'spike',
                  severity: 'critical',
                  message: 'BigQuery backfill spike',
                  month: '2026-12',
                  day: '2026-12-10',
                  status: 'open',
                  meta: { dayTotal: 9200 },
                },
              ];
          return Promise.resolve({
            data: { data: items, meta: { total: items.length, page: 1, limit: 50, totalPages: 1 } },
          });
        }
        const ackItems = acknowledged
          ? [
              {
                id: 'alt-1',
                project: { id: 'p1', name: 'web-app' },
                type: 'spike',
                severity: 'critical',
                message: 'BigQuery backfill spike',
                month: '2026-12',
                day: '2026-12-10',
                status: 'acknowledged',
              },
            ]
          : [];
        return Promise.resolve({
          data: { data: ackItems, meta: { total: ackItems.length, page: 1, limit: 50, totalPages: 1 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockImplementation((url) => {
      if (url === '/alerts/alt-1/acknowledge') {
        acknowledged = true;
        return Promise.resolve({
          data: { data: { alert: { id: 'alt-1', status: 'acknowledged' } } },
        });
      }
      return Promise.reject(new Error(`Unexpected PATCH ${url}`));
    });

    renderAppRoute('/app/alerts');

    expect(await screen.findByText('BigQuery backfill spike')).toBeInTheDocument();
    expect(await screen.findByLabelText('1 open alerts')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Acknowledge/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/alerts/alt-1/acknowledge');
      expect(screen.queryByLabelText('1 open alerts')).not.toBeInTheDocument();
    });
    expect(await screen.findByText(/alert marked acknowledged/i)).toBeInTheDocument();
  });

  it('wires Budgets, Savings, Reports, Team, and Settings (Load Demo + spike rules) to the API', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      if (url === '/workspace/settings') {
        return Promise.resolve({
          data: { data: { spikeAlertMultiplier: 2, spikeAlertMinimumAmount: 1847.85 } },
        });
      }
      if (url === '/users') {
        return Promise.resolve({
          data: {
            data: [{ id: 'usr-1', name: 'Asha Rao', email: 'asha@acme.in', role: 'admin', createdAt: '2026-12-01' }],
            meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
          },
        });
      }
      if (url === '/budgets') {
        return Promise.resolve({
          data: {
            data: [
              { id: 'bud-1', project: { id: 'p1', name: 'web-app' }, month: '2026-12', budget: 25000, spent: 22500, burnPercent: 90, status: 'warning' },
            ],
          },
        });
      }
      if (url === '/savings') {
        return Promise.resolve({
          data: {
            data: [
              { id: 'sav-1', project: null, title: 'Delete idle EBS', description: 'Unused volumes', estimatedMonthlySaving: 4500, status: 'open' },
            ],
            meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
          },
        });
      }
      if (url === '/savings/summary') {
        return Promise.resolve({
          data: { data: { open: 4500, inProgress: 0, done: 0, total: 4500 } },
        });
      }
      if (url === '/projects') {
        return Promise.resolve({ data: { data: [{ id: 'p1', name: 'web-app' }] } });
      }
      if (url === '/analytics/summary') {
        return Promise.resolve({ data: { data: { month: '2026-12', monthToDate: 22500 } } });
      }
      if (url === '/costs') {
        return Promise.resolve({ data: { data: [], meta: { total: 0, totalAmount: 0 } } });
      }
      if (url === '/reports/monthly.csv') {
        return Promise.resolve({ data: new Blob(['Month,2026-12\n'], { type: 'text/csv' }) });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    if (typeof URL.createObjectURL !== 'function') {
      URL.createObjectURL = vi.fn(() => 'blob:mock-report');
      URL.revokeObjectURL = vi.fn();
    }

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      data: { data: { spikeAlertMultiplier: 3.5, spikeAlertMinimumAmount: 2500 } },
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { data: { projects: ['web-app'], entriesCreated: 271, openAlerts: 3 } },
    });

    renderAppRoute('/app/settings');
    const primaryNav = await screen.findByRole('navigation', { name: 'Primary' });
    const multInput = await screen.findByLabelText(/Spike Multiplier/i);
    await waitFor(() => expect(multInput).toHaveValue(2));

    await user.clear(multInput);
    await user.type(multInput, '3.5');
    const minInput = screen.getByLabelText(/Spike Minimum \(INR\)/i);
    await user.clear(minInput);
    await user.type(minInput, '2500');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/workspace/settings', {
        spikeAlertMultiplier: 3.5,
        spikeAlertMinimumAmount: 2500,
      });
    });

    await user.click(screen.getByRole('button', { name: /Load Demo/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/demo/seed');
    });

    // Navigate to Budgets -> inline edit calls PUT /budgets
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { data: { budget: { id: 'bud-1', amount: 30000 } } },
    });
    await user.click(within(primaryNav).getByRole('link', { name: /^Budgets$/i }));
    expect(await screen.findByText('web-app')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Edit Limit/i }));
    const budInput = screen.getByLabelText(/Budget amount for web-app/i);
    await user.clear(budInput);
    await user.type(budInput, '30000');
    await user.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/budgets',
        expect.objectContaining({ project: 'p1', amount: 30000 })
      );
    });

    // Navigate to Savings -> Start Work calls PUT /savings/sav-1
    await user.click(within(primaryNav).getByRole('link', { name: /^Savings$/i }));
    expect(await screen.findByText(/Delete idle EBS/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Start Work/i }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/savings/sav-1', { status: 'in_progress' });
    });

    // Navigate to Reports -> Download CSV calls GET /reports/monthly.csv
    await user.click(within(primaryNav).getByRole('link', { name: /^Reports$/i }));
    expect(await screen.findByText('CLOUD SPEND SUMMARY')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Download CSV/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/reports/monthly.csv',
        expect.objectContaining({ responseType: 'blob' })
      );
    });

    // Navigate to Team -> Invite calls POST /users
    await user.click(within(primaryNav).getByRole('link', { name: /^Team$/i }));
    expect(await screen.findByText('asha@acme.in')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Invite/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/i), 'Rohan Mehta');
    await user.type(within(dialog).getByLabelText(/^Email/i), 'rohan@acme.in');
    await user.click(within(dialog).getByRole('button', { name: /Create member/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/users', {
        name: 'Rohan Mehta',
        email: 'rohan@acme.in',
      });
    });
  });

  it('enforces member read-only UI on Budgets and Settings, and handles Overview error retry', async () => {
    const user = userEvent.setup();
    let failOverview = true;

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: MEMBER_USER } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      if (url === '/budgets') {
        return Promise.resolve({
          data: {
            data: [
              { id: 'bud-1', project: { id: 'p1', name: 'web-app' }, month: '2026-12', budget: 25000, spent: 10000, burnPercent: 40, status: 'ok' },
            ],
          },
        });
      }
      if (url === '/workspace/settings') {
        return Promise.resolve({
          data: { data: { spikeAlertMultiplier: 2, spikeAlertMinimumAmount: 1847.85 } },
        });
      }
      if (url === '/analytics/summary') {
        if (failOverview) return Promise.reject(new ApiError({ status: 500, message: 'Analytics unavailable' }));
        return Promise.resolve({
          data: {
            data: { month: '2026-12', monthToDate: 1000, forecast: 2000, totalBudget: 5000, burnPercent: 20 },
          },
        });
      }
      if (url === '/analytics/trend') return Promise.resolve({ data: { data: { monthly: [], daily: [] } } });
      if (url === '/analytics/breakdown') return Promise.resolve({ data: { data: [] } });
      if (url === '/analytics/top-drivers') return Promise.resolve({ data: { data: [] } });
      if (url === '/alerts') return Promise.resolve({ data: { data: [], meta: { total: 0 } } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const { unmount } = renderAppRoute('/app/budgets');
    expect(await screen.findByText('web-app')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Limit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete web-app budget/i })).not.toBeInTheDocument();

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(primaryNav).queryByRole('link', { name: /^Team$/i })).not.toBeInTheDocument();

    await user.click(within(primaryNav).getByRole('link', { name: /^Settings$/i }));
    const multInput = await screen.findByLabelText(/Spike Multiplier/i);
    expect(multInput).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Save Changes/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Load Demo/i })).not.toBeInTheDocument();
    unmount();

    // Overview error -> retry recovers
    renderAppRoute('/app/overview');
    expect(await screen.findByText('Analytics unavailable')).toBeInTheDocument();
    failOverview = false;
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByText('₹1,000.00')).toBeInTheDocument();
  });

  it('handles Reset Demo, Budget delete, Team 409/delete, and Reports meta.total preview note', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      if (url === '/workspace/settings') {
        return Promise.resolve({
          data: { data: { spikeAlertMultiplier: 2, spikeAlertMinimumAmount: 1847.85 } },
        });
      }
      if (url === '/budgets') {
        return Promise.resolve({
          data: {
            data: [
              { id: 'bud-1', project: { id: 'p1', name: 'web-app' }, month: '2026-12', budget: 25000, spent: 22500, burnPercent: 90, status: 'warning' },
            ],
          },
        });
      }
      if (url === '/users') {
        return Promise.resolve({
          data: {
            data: [
              { id: 'usr-1', name: 'Asha Rao', email: 'asha@acme.in', role: 'admin', createdAt: '2026-12-01' },
              { id: 'usr-2', name: 'Rohan Mehta', email: 'rohan@acme.in', role: 'member', createdAt: '2026-12-02' },
            ],
            meta: { total: 2, page: 1, limit: 100, totalPages: 1 },
          },
        });
      }
      if (url === '/analytics/summary') {
        return Promise.resolve({ data: { data: { month: '2026-12', monthToDate: 50000 } } });
      }
      if (url === '/costs') {
        return Promise.resolve({
          data: {
            data: [{ id: 'c1', date: '2026-12-01', project: { id: 'p1', name: 'web-app' }, provider: 'AWS', service: 'EC2', environment: 'prod', amount: 500 }],
            meta: { total: 140, totalAmount: 50000 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ data: { data: { message: 'ok' } } });
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError({ status: 409, code: 'CONFLICT', message: 'Email is already registered' })
    );

    renderAppRoute('/app/settings');
    const primaryNav = await screen.findByRole('navigation', { name: 'Primary' });

    // Settings -> Reset Demo
    await user.click(await screen.findByRole('button', { name: /Reset Demo/i }));
    const resetDialog = screen.getByRole('dialog');
    await user.click(within(resetDialog).getByRole('button', { name: /Reset demo data/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('/demo/reset'));

    // Budgets -> Delete budget
    await user.click(within(primaryNav).getByRole('link', { name: /^Budgets$/i }));
    await user.click(await screen.findByRole('button', { name: /Delete web-app budget/i }));
    const budDialog = screen.getByRole('dialog');
    await user.click(within(budDialog).getByRole('button', { name: /Delete budget/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('/budgets/bud-1'));

    // Reports -> meta.total shows 140 ledger items & preview note
    await user.click(within(primaryNav).getByRole('link', { name: /^Reports$/i }));
    expect(await screen.findByText(/140 ledger items/i)).toBeInTheDocument();
    expect(screen.getByText(/Showing first 1 of 140 entries in preview/i)).toBeInTheDocument();

    // Team -> 409 duplicate email mapped & member delete calls DELETE /users/usr-2
    await user.click(within(primaryNav).getByRole('link', { name: /^Team$/i }));
    await user.click(await screen.findByRole('button', { name: /Invite/i }));
    const inviteDialog = screen.getByRole('dialog');
    await user.type(within(inviteDialog).getByLabelText(/^Name/i), 'Duplicate');
    await user.type(within(inviteDialog).getByLabelText(/^Email/i), 'asha@acme.in');
    await user.click(within(inviteDialog).getByRole('button', { name: /Create member/i }));
    expect(await within(inviteDialog).findByText(/Email is already registered/i)).toBeInTheDocument();
    await user.click(within(inviteDialog).getByRole('button', { name: /Cancel/i }));

    await user.click(screen.getByRole('button', { name: /Remove Rohan Mehta/i }));
    const removeDialog = screen.getByRole('dialog');
    await user.click(within(removeDialog).getByRole('button', { name: /^Remove$/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('/users/usr-2'));
  });

  it('validates Settings thresholds and Savings modal form + delete flow', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      if (url === '/workspace/settings') {
        return Promise.resolve({
          data: { data: { spikeAlertMultiplier: 2, spikeAlertMinimumAmount: 1847.85 } },
        });
      }
      if (url === '/projects') {
        return Promise.resolve({ data: { data: [{ id: 'p1', name: 'web-app' }] } });
      }
      if (url === '/savings') {
        return Promise.resolve({
          data: {
            data: [
              { id: 'sav-1', project: { id: 'p1', name: 'web-app' }, title: 'Idle EBS cleanup', description: 'Old snaps', estimatedMonthlySaving: 1200, status: 'open' },
            ],
            meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
          },
        });
      }
      if (url === '/savings/summary') {
        return Promise.resolve({ data: { data: { open: 1200, inProgress: 0, done: 0, total: 1200 } } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        data: {
          saving: { id: 'sav-2', project: { id: 'p1', name: 'web-app' }, title: 'Spot nodes', estimatedMonthlySaving: 3500, status: 'open' },
        },
      },
    });
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({
      data: { data: { message: 'Saving deleted successfully' } },
    });

    renderAppRoute('/app/settings');
    const primaryNav = await screen.findByRole('navigation', { name: 'Primary' });

    // Settings validation blocks multiplier > 20
    const multInput = await screen.findByLabelText(/Spike Multiplier/i);
    await waitFor(() => expect(multInput).toHaveValue(2));
    await user.clear(multInput);
    await user.type(multInput, '25');
    await user.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(await screen.findByText(/Enter a multiplier between 1 and 20/i)).toBeInTheDocument();

    // Navigate to Savings -> validate modal form, create idea, and delete existing idea
    await user.click(within(primaryNav).getByRole('link', { name: /^Savings$/i }));
    await user.click(await screen.findByRole('button', { name: /Add Idea/i }));

    const modal = screen.getByRole('dialog');
    await user.type(within(modal).getByLabelText(/Estimated Monthly Saving/i), '10.123');
    await user.click(within(modal).getByRole('button', { name: /Save idea/i }));

    expect(await within(modal).findByText(/Title is required/i)).toBeInTheDocument();
    expect(within(modal).getByText(/max 2 decimals/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.type(within(modal).getByLabelText(/^Title/i), 'Spot nodes');
    const amtInput = within(modal).getByLabelText(/Estimated Monthly Saving/i);
    await user.clear(amtInput);
    await user.type(amtInput, '3500');
    await user.click(within(modal).getByRole('button', { name: /Save idea/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/savings',
        expect.objectContaining({
          project: 'p1',
          title: 'Spot nodes',
          estimatedMonthlySaving: 3500,
          status: 'open',
        })
      );
    });

    await user.click(screen.getByRole('button', { name: /Delete Idle EBS cleanup/i }));
    const confirmDialog = screen.getByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /^Delete$/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('/savings/sav-1'));
  });

  it('shows masked temporary password dialog for auto-generated member with Show/Copy/Done & Escape clear, and skips it for manual password', async () => {
    const user = userEvent.setup();
    const writeTextSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/alerts/count') return Promise.resolve({ data: { data: { count: 0 } } });
      if (url === '/users') {
        return Promise.resolve({
          data: {
            data: [{ id: 'usr-1', name: 'Asha Rao', email: 'asha@acme.in', role: 'admin', createdAt: '2026-12-01' }],
            meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            user: { id: 'usr-2', name: 'Kavya Sharma', email: 'kavya@acme.in', role: 'member' },
            temporaryPassword: 'GeneratedPass1A',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            user: { id: 'usr-3', name: 'Manual User', email: 'manual@acme.in', role: 'member' },
          },
        },
      });

    const { unmount } = renderAppRoute('/app/team');
    expect(await screen.findByText('asha@acme.in')).toBeInTheDocument();

    // 1. Auto-generated password -> opens Temporary Password dialog
    await user.click(screen.getByRole('button', { name: /Invite/i }));
    const inviteDialog = screen.getByRole('dialog');
    await user.type(within(inviteDialog).getByLabelText(/^Name/i), 'Kavya Sharma');
    await user.type(within(inviteDialog).getByLabelText(/^Email/i), 'kavya@acme.in');
    await user.click(within(inviteDialog).getByRole('button', { name: /Create member/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenNthCalledWith(1, '/users', {
        name: 'Kavya Sharma',
        email: 'kavya@acme.in',
      });
    });

    const tempDialog = await screen.findByRole('dialog', { name: /Temporary Password/i });
    expect(within(tempDialog).getByText('Kavya Sharma')).toBeInTheDocument();
    expect(within(tempDialog).getByText('kavya@acme.in')).toBeInTheDocument();
    expect(within(tempDialog).getByText(/will not be shown again/i)).toBeInTheDocument();

    // Hidden by default -> Show toggles to text -> Hide toggles back to password
    const pwdInput = within(tempDialog).getByLabelText(/^Temporary Password$/i);
    expect(pwdInput).toHaveAttribute('type', 'password');
    expect(pwdInput).toHaveValue('GeneratedPass1A');

    await user.click(within(tempDialog).getByRole('button', { name: /^Show$/i }));
    expect(pwdInput).toHaveAttribute('type', 'text');

    await user.click(within(tempDialog).getByRole('button', { name: /^Hide$/i }));
    expect(pwdInput).toHaveAttribute('type', 'password');

    // Copy calls clipboard and announces 'Copied' via aria-live status
    await user.click(within(tempDialog).getByRole('button', { name: /^Copy$/i }));
    expect(writeTextSpy).toHaveBeenCalledWith('GeneratedPass1A');
    const liveStatus = within(tempDialog).getByRole('status');
    expect(liveStatus).toHaveAttribute('aria-live', 'polite');
    expect(liveStatus).toHaveTextContent('Copied');

    // Closing with Done removes dialog & password from DOM
    await user.click(within(tempDialog).getByRole('button', { name: /^Done$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Temporary Password/i })).not.toBeInTheDocument();
      expect(screen.queryByDisplayValue('GeneratedPass1A')).not.toBeInTheDocument();
    });

    // 2. Manual password path -> does NOT open Temporary Password dialog
    await user.click(screen.getByRole('button', { name: /Invite/i }));
    const manualDialog = screen.getByRole('dialog', { name: /Invite Workspace Member/i });
    await user.type(within(manualDialog).getByLabelText(/^Name/i), 'Manual User');
    await user.type(within(manualDialog).getByLabelText(/^Email/i), 'manual@acme.in');
    await user.type(within(manualDialog).getByLabelText(/Temporary Password/i), 'ManualPass1');
    await user.click(within(manualDialog).getByRole('button', { name: /Create member/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenNthCalledWith(2, '/users', {
        name: 'Manual User',
        email: 'manual@acme.in',
        password: 'ManualPass1',
      });
    });
    expect(screen.queryByRole('dialog', { name: /Temporary Password/i })).not.toBeInTheDocument();
    expect(await screen.findByText(/Manual User added as workspace member/i)).toBeInTheDocument();

    // 3. Verify Escape key closes dialog and clears temporary password
    postSpy.mockResolvedValueOnce({
      data: {
        data: {
          user: { id: 'usr-4', name: 'Esc Test', email: 'esc@acme.in', role: 'member' },
          temporaryPassword: 'EscTempPass1',
        },
      },
    });
    await user.click(screen.getByRole('button', { name: /Invite/i }));
    const escInvite = screen.getByRole('dialog', { name: /Invite Workspace Member/i });
    await user.type(within(escInvite).getByLabelText(/^Name/i), 'Esc Test');
    await user.type(within(escInvite).getByLabelText(/^Email/i), 'esc@acme.in');
    await user.click(within(escInvite).getByRole('button', { name: /Create member/i }));

    const escTempDialog = await screen.findByRole('dialog', { name: /Temporary Password/i });
    const doneBtn = within(escTempDialog).getByRole('button', { name: /^Done$/i });
    doneBtn.focus();
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Temporary Password/i })).not.toBeInTheDocument();
      expect(screen.queryByDisplayValue('EscTempPass1')).not.toBeInTheDocument();
    });

    unmount();
  });
});

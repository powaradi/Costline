import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import { apiClient, ApiError } from '../src/api/client';
import { AppShell } from '../src/components/layout/app-shell';
import { ToastProvider } from '../src/components/ui';
import { AuthProvider } from '../src/features/auth/auth-context';
import { ThemeProvider } from '../src/hooks/use-theme';
import { MockStoreProvider } from '../src/mocks/mock-data';
import { CostsPage } from '../src/pages/costs-page';
import { ProjectsPage } from '../src/pages/projects-page';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

function renderCostsAndProjects({ initialEntries = ['/app/costs'] } = {}) {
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
                <LocationProbe />
                <Routes>
                  <Route path="/app" element={<AppShell />}>
                    <Route path="costs" element={<CostsPage />} />
                    <Route path="projects" element={<ProjectsPage />} />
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
  workspace: { id: 'ws-1', name: 'Acme Cloud', currency: 'INR' },
};

const MEMBER_USER = {
  id: 'usr-2',
  name: 'Rohan Mehta',
  email: 'rohan@acme.in',
  role: 'member',
  workspace: { id: 'ws-1', name: 'Acme Cloud', currency: 'INR' },
};

const PROJECTS = [
  { id: 'proj-1', name: 'web-app', description: 'Customer web API' },
  { id: 'proj-2', name: 'data-pipeline', description: 'ETL warehouse' },
];

const COST_ITEMS = [
  {
    id: 'cost-1',
    project: { id: 'proj-1', name: 'web-app' },
    provider: 'AWS',
    service: 'EC2',
    environment: 'prod',
    date: '2026-12-10',
    amount: 1847.85,
    notes: 'Web nodes',
    source: 'manual',
  },
];

describe('TASK C2: Costs and Projects Real API Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('syncs filters, sort, and pagination to URL query string and shows meta.totalAmount', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      }
      if (url === '/projects') {
        return Promise.resolve({ data: { data: PROJECTS, meta: { total: 2, page: 1, limit: 100, totalPages: 1 } } });
      }
      if (url === '/costs') {
        return Promise.resolve({
          data: {
            data: COST_ITEMS,
            meta: { page: 1, limit: 6, total: 12, totalPages: 2, totalAmount: 98450.25 },
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderCostsAndProjects({ initialEntries: ['/app/costs'] });

    expect(await screen.findByText('₹98,450.25')).toBeInTheDocument();

    // Provider filter -> URL query string & API param
    await user.selectOptions(screen.getByLabelText(/^Provider$/i), 'AWS');
    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('provider=AWS');
    });

    // Search filter -> URL query string
    const searchInput = screen.getByLabelText(/^Search$/i);
    await user.type(searchInput, 'ec2');
    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('q=ec2');
    });

    // Click Amount sort column -> updates sort in URL
    await user.click(screen.getByRole('button', { name: /Amount \(INR\)/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('sort=-amount');
    });

    // Next page -> updates page=2 in URL
    await user.click(screen.getByRole('button', { name: /Next page/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('page=2');
    });

    const lastCostCall = [...getSpy.mock.calls].reverse().find(([url]) => url === '/costs');
    expect(lastCostCall[1].params).toMatchObject({
      provider: 'AWS',
      q: 'ec2',
      sort: '-amount',
      page: 2,
      limit: 6,
    });
  });

  it('validates cost form client-side, maps 422 server errors to fields, and submits POST /costs', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/costs') {
        return Promise.resolve({
          data: { data: COST_ITEMS, meta: { page: 1, limit: 6, total: 1, totalPages: 1, totalAmount: 1847.85 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(
        new ApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: [{ path: 'amount', message: 'Server rejected amount value' }],
        })
      )
      .mockResolvedValueOnce({
        data: { data: { cost: { ...COST_ITEMS[0], id: 'cost-2', service: 'RDS', amount: 500 } } },
      });

    renderCostsAndProjects({ initialEntries: ['/app/costs'] });
    await screen.findByText('EC2');

    await user.click(screen.getByRole('button', { name: /Add cost/i }));
    const drawer = screen.getByRole('dialog');

    // Submit with blank service & invalid >2 decimal amount triggers client validation
    await user.type(within(drawer).getByLabelText(/Amount \(INR\)/i), '12.345');
    await user.click(within(drawer).getByRole('button', { name: /Save cost/i }));

    expect(await within(drawer).findByText(/Service is required/i)).toBeInTheDocument();
    expect(within(drawer).getByText(/max 2 decimals/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Fix inputs so client validation passes -> first server call returns 422 on amount
    await user.type(within(drawer).getByLabelText(/^Service/i), 'RDS');
    const amountInput = within(drawer).getByLabelText(/Amount \(INR\)/i);
    await user.clear(amountInput);
    await user.type(amountInput, '500');
    await user.click(within(drawer).getByRole('button', { name: /Save cost/i }));

    expect(await within(drawer).findByText(/Server rejected amount value/i)).toBeInTheDocument();

    // Retry submit -> POST /costs succeeds
    await user.click(within(drawer).getByRole('button', { name: /Save cost/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/costs',
        expect.objectContaining({
          project: 'proj-1',
          provider: 'AWS',
          service: 'RDS',
          environment: 'prod',
          amount: 500,
        })
      );
    });
  });

  it('runs the 3-step CSV import wizard (template, dryRun errors, confirm import) and hides admin flag for members', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/costs') {
        return Promise.resolve({
          data: { data: COST_ITEMS, meta: { page: 1, limit: 6, total: 1, totalPages: 1, totalAmount: 1847.85 } },
        });
      }
      if (url === '/costs/import/template') {
        return Promise.resolve({ data: new Blob(['date,provider\n'], { type: 'text/csv' }) });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            totalRows: 3,
            valid: 2,
            invalid: 1,
            imported: 0,
            errors: [{ row: 4, field: 'amount', message: 'Amount cannot be negative' }],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            totalRows: 3,
            valid: 2,
            invalid: 1,
            imported: 2,
            errors: [{ row: 4, field: 'amount', message: 'Amount cannot be negative' }],
          },
        },
      });

    if (typeof URL.createObjectURL !== 'function') {
      URL.createObjectURL = vi.fn(() => 'blob:mock-template');
      URL.revokeObjectURL = vi.fn();
    }

    const { unmount } = renderCostsAndProjects({ initialEntries: ['/app/costs'] });
    await screen.findByText('EC2');

    await user.click(screen.getByRole('button', { name: /Import CSV/i }));
    const modal = screen.getByRole('dialog');

    // Admin sees createMissingProjects checkbox & can download template
    const adminCheckbox = within(modal).getByLabelText(/Create missing projects automatically/i);
    await user.click(adminCheckbox);
    await user.click(within(modal).getByRole('button', { name: /Download Template/i }));

    // Upload CSV file and run dryRun
    const fileInput = within(modal).getByLabelText(/CSV file upload/i);
    const csvFile = new File(['date,provider,service,project,environment,amount\n'], 'costs.csv', {
      type: 'text/csv',
    });
    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    await user.click(within(modal).getByRole('button', { name: /Run Dry Check/i }));

    // Step 2 displays dry-run counts and row-errors table
    expect(await within(modal).findByText('Amount cannot be negative')).toBeInTheDocument();
    expect(within(modal).getByText('4')).toBeInTheDocument();
    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      '/costs/import',
      expect.any(FormData),
      { params: { dryRun: 'true', createMissingProjects: 'true' } }
    );

    // Advance to Step 3 and commit import (without dryRun)
    await user.click(within(modal).getByRole('button', { name: /Continue/i }));
    await user.click(within(modal).getByRole('button', { name: /Import 2 Valid Rows/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenNthCalledWith(
        2,
        '/costs/import',
        expect.any(FormData),
        { params: { dryRun: 'false', createMissingProjects: 'true' } }
      );
    });
    expect(await screen.findByText(/2 valid entries added to ledger/i)).toBeInTheDocument();

    unmount();

    // Re-render as member -> createMissingProjects option is hidden
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: MEMBER_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/costs') {
        return Promise.resolve({
          data: { data: COST_ITEMS, meta: { page: 1, limit: 6, total: 1, totalPages: 1, totalAmount: 1847.85 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderCostsAndProjects({ initialEntries: ['/app/costs'] });
    await screen.findByText('EC2');
    await user.click(screen.getByRole('button', { name: /Import CSV/i }));
    expect(
      screen.queryByLabelText(/Create missing projects automatically/i)
    ).not.toBeInTheDocument();
  });

  it('shows monthly spend on Projects, hides admin controls from members, and surfaces 409 PROJECT_HAS_COSTS', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: MEMBER_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/budgets') {
        return Promise.resolve({
          data: {
            data: [
              { project: { id: 'proj-1', name: 'web-app' }, budget: 50000, spent: 42500, burnPercent: 85, status: 'warning' },
              { project: { id: 'proj-2', name: 'data-pipeline' }, budget: null, spent: 12000, burnPercent: 0, status: 'ok' },
            ],
          },
        });
      }
      if (url === '/costs') return Promise.resolve({ data: { data: COST_ITEMS, meta: { total: 1, totalAmount: 1847.85 } } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const { unmount } = renderCostsAndProjects({ initialEntries: ['/app/projects'] });
    expect(await screen.findByText('₹42,500.00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Project/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete web-app/i })).not.toBeInTheDocument();
    unmount();

    // Admin tries deleting project with costs -> 409 message shown in toast
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/budgets') return Promise.resolve({ data: { data: [] } });
      if (url === '/costs') return Promise.resolve({ data: { data: [], meta: { total: 0, totalAmount: 0 } } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    vi.spyOn(apiClient, 'delete').mockRejectedValue(
      new ApiError({
        status: 409,
        code: 'PROJECT_HAS_COSTS',
        message: 'Cannot delete a project with existing cost entries',
      })
    );

    renderCostsAndProjects({ initialEntries: ['/app/projects'] });
    await screen.findByText('WEB-APP');

    await user.click(screen.getByRole('button', { name: /Delete web-app/i }));
    const confirmModal = screen.getByRole('dialog');
    await user.click(within(confirmModal).getByRole('button', { name: /^Delete$/i }));

    expect(
      await screen.findByText(/Cannot delete a project with existing cost entries/i)
    ).toBeInTheDocument();
  });

  it('edits and deletes a cost entry, and clamps out-of-range page params cleanly', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/costs') {
        return Promise.resolve({
          data: { data: COST_ITEMS, meta: { page: 1, limit: 6, total: 1, totalPages: 1, totalAmount: 1847.85 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { data: { cost: { ...COST_ITEMS[0], amount: 2200 } } },
    });
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({
      data: { data: { message: 'Cost entry deleted successfully' } },
    });

    renderCostsAndProjects({ initialEntries: ['/app/costs?page=3'] });
    await screen.findByText('EC2');

    // Out-of-range ?page=3 is automatically clamped out of URL when totalPages === 1
    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).not.toContain('page=3');
    });

    // Edit cost entry
    await user.click(screen.getByRole('button', { name: /^Edit$/i }));
    const drawer = screen.getByRole('dialog');
    const amountInput = within(drawer).getByLabelText(/Amount \(INR\)/i);
    await user.clear(amountInput);
    await user.type(amountInput, '2200');
    await user.click(within(drawer).getByRole('button', { name: /Save changes/i }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/costs/cost-1',
        expect.objectContaining({ amount: 2200, service: 'EC2' })
      );
    });
    expect(await screen.findByText(/EC2 entry saved/i)).toBeInTheDocument();

    // Delete cost entry
    await user.click(screen.getByRole('button', { name: /Delete EC2/i }));
    const confirmModal = screen.getByRole('dialog');
    await user.click(within(confirmModal).getByRole('button', { name: /Delete entry/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/costs/cost-1');
    });
    expect(await screen.findByText(/Cost entry removed/i)).toBeInTheDocument();
  });

  it('creates and edits a project on ProjectsPage and maps 409 duplicate name error', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: PROJECTS } });
      if (url === '/budgets') return Promise.resolve({ data: { data: [] } });
      if (url === '/costs') return Promise.resolve({ data: { data: [], meta: { total: 0, totalAmount: 0 } } });
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValueOnce(
        new ApiError({
          status: 409,
          code: 'CONFLICT',
          message: 'A resource with this name already exists',
        })
      )
      .mockResolvedValueOnce({
        data: { data: { project: { id: 'proj-3', name: 'ml-lab', description: 'GPU jobs' } } },
      });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { data: { project: { id: 'proj-1', name: 'web-app-v2', description: 'Updated' } } },
    });

    renderCostsAndProjects({ initialEntries: ['/app/projects'] });
    await screen.findByText('WEB-APP');

    // Create project -> hits 409 duplicate name error mapped to Project Name field
    await user.click(screen.getByRole('button', { name: /New Project/i }));
    const createModal = screen.getByRole('dialog');
    await user.type(within(createModal).getByLabelText(/Project Name/i), 'web-app');
    await user.click(within(createModal).getByRole('button', { name: /^Create$/i }));
    expect(
      await within(createModal).findByText(/A resource with this name already exists/i)
    ).toBeInTheDocument();

    const nameInput = within(createModal).getByLabelText(/Project Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'ml-lab');
    await user.click(within(createModal).getByRole('button', { name: /^Create$/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenLastCalledWith('/projects', { name: 'ml-lab', description: '' });
    });

    // Edit existing project
    await user.click(screen.getByRole('button', { name: /Edit web-app/i }));
    const editModal = screen.getByRole('dialog');
    const editName = within(editModal).getByLabelText(/Project Name/i);
    await user.clear(editName);
    await user.type(editName, 'web-app-v2');
    await user.click(within(editModal).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/projects/proj-1',
        expect.objectContaining({ name: 'web-app-v2' })
      );
    });
  });

  it('opens New project dialog on empty ProjectsPage and opens Import CSV / Add cost (with no-project message) on empty CostsPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve({ data: { data: { user: ADMIN_USER } } });
      if (url === '/projects') return Promise.resolve({ data: { data: [], meta: { total: 0 } } });
      if (url === '/budgets') return Promise.resolve({ data: { data: [] } });
      if (url === '/costs') {
        return Promise.resolve({
          data: { data: [], meta: { page: 1, limit: 6, total: 0, totalPages: 1, totalAmount: 0 } },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    const { unmount } = renderCostsAndProjects({ initialEntries: ['/app/projects'] });
    expect(await screen.findByText(/No projects yet/i)).toBeInTheDocument();

    // Empty-state "New project" button (and header "New Project") must open the modal
    await user.click(screen.getAllByRole('button', { name: /New project/i })[0]);
    const projectDialog = await screen.findByRole('dialog');
    expect(within(projectDialog).getByLabelText(/Project Name/i)).toBeInTheDocument();

    unmount();

    renderCostsAndProjects({ initialEntries: ['/app/costs'] });
    expect(await screen.findByText(/No cost entries recorded/i)).toBeInTheDocument();

    // "Import CSV" must open the 3-step CSV import modal even when workspace has 0 costs/projects
    await user.click(screen.getByRole('button', { name: /Import CSV/i }));
    const importDialog = await screen.findByRole('dialog');
    expect(within(importDialog).getByText(/Import Costs — Step 1 of 3/i)).toBeInTheDocument();
    await user.click(within(importDialog).getByRole('button', { name: /Cancel/i }));

    // "Add cost" must open the drawer and show a clear "create a project first" message
    await user.click(screen.getAllByRole('button', { name: /Add cost/i })[0]);
    const costDrawer = await screen.findByRole('dialog');
    expect(within(costDrawer).getByText(/create a project first/i)).toBeInTheDocument();
  });
});

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCosts } from '../api/costs';
import {
  createProject,
  deleteProject,
  fetchBudgetsByMonth,
  fetchProjects,
  updateProject,
} from '../api/projects';
import { PageStateFrame } from '../components/layout/page-state-frame';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Progress,
  Textarea,
  useToast,
} from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

function getCurrentUtcMonth() {
  return new Date().toISOString().slice(0, 7);
}

function getMonthSpendLabel(month) {
  const [year, m] = month.split('-').map(Number);
  const dt = new Date(Date.UTC(year, (m || 1) - 1, 1));
  return `${dt.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })} spend`;
}

export function ProjectsPage() {
  const { user, isMockMode } = useAuth();
  const { projects: mockProjects, setProjects: setMockProjects, budgets: mockBudgets, costs: mockCosts } =
    useMockStore();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState('');
  const [descError, setDescError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const isAdmin = user?.role === 'admin';
  const currentMonth = isMockMode ? '2026-12' : getCurrentUtcMonth();
  const spendSubtitle = getMonthSpendLabel(currentMonth);

  const projectsQuery = useQuery({
    queryKey: ['projects', 'list'],
    queryFn: () => fetchProjects({ page: 1, limit: 100 }),
    enabled: !isMockMode,
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', currentMonth],
    queryFn: () => fetchBudgetsByMonth(currentMonth),
    enabled: !isMockMode,
  });

  const recentCostsQuery = useQuery({
    queryKey: ['costs', 'recent-activity'],
    queryFn: () => fetchCosts({ page: 1, limit: 3, sort: '-date' }),
    enabled: !isMockMode,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['costs'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }) => (id ? updateProject(id, payload) : createProject(payload)),
    onSuccess: () => {
      invalidateAll();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteProject(id),
    onSuccess: () => {
      invalidateAll();
    },
  });

  const projectsWithSpend = useMemo(() => {
    if (isMockMode) {
      return mockProjects.map((proj) => {
        const budgetRecord = mockBudgets.find(
          (b) => b.projectId === proj.id && b.month === currentMonth
        );
        const budgetAmt = budgetRecord?.budget ?? 0;
        const spent = proj.monthSpend ?? 0;
        const burnPercent = budgetAmt > 0 ? (spent / budgetAmt) * 100 : 0;
        const burnStatus =
          budgetAmt <= 0 ? 'ok' : burnPercent >= 100 ? 'over' : burnPercent >= 80 ? 'warning' : 'ok';
        return {
          ...proj,
          spent,
          budgetAmt,
          burnPercent,
          burnStatus,
        };
      });
    }

    const items = projectsQuery.data?.items ?? [];
    const budgetMap = new Map((budgetsQuery.data ?? []).map((b) => [b.project?.id, b]));

    return items.map((proj) => {
      const stats = budgetMap.get(proj.id);
      const budgetAmt = stats?.budget ?? 0;
      const spent = stats?.spent ?? 0;
      const burnPercent = stats?.burnPercent ?? 0;
      const burnStatus = stats?.status ?? 'ok';
      return {
        ...proj,
        spent,
        budgetAmt,
        burnPercent,
        burnStatus,
      };
    });
  }, [isMockMode, mockProjects, mockBudgets, currentMonth, projectsQuery.data, budgetsQuery.data]);

  const recentActivity = useMemo(() => {
    const sourceCosts = isMockMode ? mockCosts.slice(0, 3) : (recentCostsQuery.data?.items ?? []);
    return sourceCosts.map((entry) => {
      const projectName =
        (entry.project && typeof entry.project === 'object' ? entry.project.name : null) ||
        entry.projectName ||
        'Project';
      return {
        id: entry.id,
        date: entry.date,
        label: `${String(entry.provider || '').toUpperCase()} · ${entry.service}`,
        detail: `${projectName} logged ${formatINR(entry.amount)} (${entry.environment}).`,
      };
    });
  }, [isMockMode, mockCosts, recentCostsQuery.data]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setNameError('');
    setDescError('');
    setModalOpen(true);
  };

  const openEdit = (proj) => {
    setEditing(proj);
    setName(proj.name);
    setDescription(proj.description || '');
    setNameError('');
    setDescError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName) {
      setNameError('Project name is required');
      return;
    }

    if (isMockMode) {
      if (editing) {
        setMockProjects((prev) =>
          prev.map((p) =>
            p.id === editing.id ? { ...p, name: trimmedName, description: trimmedDescription } : p
          )
        );
        addToast({ title: 'Updated', message: `Project ${trimmedName} updated.`, tone: 'success' });
      } else {
        setMockProjects((prev) => [
          ...prev,
          { id: `proj-${Date.now()}`, name: trimmedName, description: trimmedDescription, monthSpend: 0 },
        ]);
        addToast({ title: 'Created', message: `Project ${trimmedName} created.`, tone: 'success' });
      }
      setModalOpen(false);
      return;
    }

    try {
      await saveMutation.mutateAsync({
        id: editing?.id,
        payload: { name: trimmedName, description: trimmedDescription },
      });
      addToast({
        title: editing ? 'Updated' : 'Created',
        message: editing ? `Project ${trimmedName} updated.` : `Project ${trimmedName} created.`,
        tone: 'success',
      });
      setModalOpen(false);
    } catch (err) {
      if (err?.status === 422 && Array.isArray(err.details)) {
        for (const issue of err.details) {
          if (issue.path === 'name') setNameError(issue.message);
          if (issue.path === 'description') setDescError(issue.message);
        }
      } else if (err?.status === 409) {
        setNameError(err.message || 'A project with this name already exists');
      } else {
        addToast({
          title: 'Save failed',
          message: err?.message || 'Unable to save project.',
          tone: 'danger',
        });
      }
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    if (isMockMode) {
      const hasCosts = mockCosts.some((c) => c.projectId === deleteTarget.id);
      if (hasCosts) {
        addToast({
          title: '409 Conflict',
          message: 'Cannot delete a project with existing cost entries.',
          tone: 'danger',
        });
        setDeleteTarget(null);
        return;
      }
      setMockProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      addToast({ title: 'Deleted', message: 'Project removed.', tone: 'success' });
      return;
    }

    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      addToast({ title: 'Deleted', message: 'Project removed.', tone: 'success' });
    } catch (err) {
      setDeleteTarget(null);
      addToast({
        title: err?.status === 409 ? '409 Conflict' : 'Delete failed',
        message: err?.message || 'Unable to delete project.',
        tone: 'danger',
      });
    }
  };

  const isLoadingPage = !isMockMode && (projectsQuery.isLoading || budgetsQuery.isLoading);
  const isErrorPage = !isMockMode && (projectsQuery.isError || budgetsQuery.isError);
  const pageErrorMessage = projectsQuery.error?.message || budgetsQuery.error?.message;

  return (
    <PageStateFrame
      eyebrow="03 / CLOUD FINANCE"
      title="PROJECTS"
      subtitle="See what each project costs and who owns its monthly cap."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={pageErrorMessage}
      onRetry={() => {
        projectsQuery.refetch();
        budgetsQuery.refetch();
        recentCostsQuery.refetch();
      }}
      isEmpty={!isLoadingPage && !isErrorPage && projectsWithSpend.length === 0}
      emptyTitle="No projects yet"
      emptyDescription="Create a project before logging cloud expenses."
      emptyActionLabel={isAdmin ? 'New project' : undefined}
      onEmptyAction={isAdmin ? openCreate : undefined}
      action={
        isAdmin && (
          <Button variant="primary" onClick={openCreate}>
            <Plus
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span>New Project</span>
          </Button>
        )
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {projectsWithSpend.map((proj, index) => {
          const code = `PRJ-${String(index + 1).padStart(3, '0')}`;
          const headerVariant = index % 3 === 2 ? 'primary' : 'accent';

          return (
            <Card key={proj.id} title={proj.name.toUpperCase()} headerVariant={headerVariant}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  {code}
                </span>
                <Badge value="active" label="ACTIVE" />
              </div>

              <div className="mono-num text-3xl font-semibold text-text">
                {formatINR(proj.spent)}
              </div>
              <p className="font-body italic text-sm text-text/80 pb-3 border-b-[2px] border-border">
                {spendSubtitle}
              </p>

              <div className="mt-3 flex flex-col gap-2 font-mono text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text/70 uppercase">SCOPE /</span>
                  <span className="truncate text-right text-text">
                    {proj.description || 'Core cloud workload'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text/70 uppercase">BUDGET /</span>
                  <span className="mono-num font-semibold text-text">
                    {proj.budgetAmt > 0 ? formatINR(proj.budgetAmt) : 'Not set'}
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <Progress
                  value={proj.burnPercent}
                  status={proj.burnStatus}
                  segments={10}
                  label={`${proj.name} budget burn`}
                />
              </div>

              <div className="mt-4 pt-3 flex items-center justify-between gap-2">
                <Link
                  to={`/app/costs?project=${proj.id}`}
                  className="inline-flex items-center justify-center min-h-[40px] px-4 font-display text-xs uppercase tracking-wide bg-surface text-text border-[3px] border-border shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 transition-transform duration-150"
                >
                  VIEW COSTS
                </Link>
                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${proj.name}`}
                      onClick={() => openEdit(proj)}
                    >
                      <Pencil
                        className="h-4 w-4"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${proj.name}`}
                      onClick={() => setDeleteTarget(proj)}
                    >
                      <Trash2
                        className="h-4 w-4 text-danger"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card title="PROJECT ACTIVITY" headerVariant="primary" noPadding className="mt-6">
        <div className="divide-y divide-border/25">
          {recentActivity.length === 0 ? (
            <p className="p-4 font-body italic text-sm text-text/80">
              No recent project cost activity recorded.
            </p>
          ) : (
            recentActivity.map((item, idx) => (
              <div
                key={item.id}
                className={`px-4 py-3 ${idx % 2 === 1 ? 'bg-surface-2' : 'bg-surface'}`}
              >
                <div className="font-mono text-[11px] uppercase tracking-wider text-primary">
                  {item.date} · {item.label}
                </div>
                <p className="font-body text-sm text-text mt-0.5">{item.detail}</p>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Project' : 'New Project'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="project-form"
              loading={saveMutation.isPending}
            >
              {editing ? 'Save' : 'Create'}
            </Button>
          </>
        }
      >
        <form id="project-form" onSubmit={handleSave} noValidate className="flex flex-col gap-4">
          <Input
            label="Project Name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameError('');
            }}
            error={nameError}
            placeholder="web-app"
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setDescError('');
            }}
            error={descError}
            placeholder="Short summary of services in this project"
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Project"
        message={`Delete project "${deleteTarget?.name}"? Projects with existing cost entries cannot be removed.`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </PageStateFrame>
  );
}

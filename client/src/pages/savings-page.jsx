import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fetchProjects } from '../api/projects';
import {
  createSaving,
  deleteSaving,
  fetchSavings,
  fetchSavingsSummary,
  updateSaving,
} from '../api/savings';
import { PageStateFrame } from '../components/layout/page-state-frame';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Select,
  Textarea,
  useToast,
} from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

const COLUMNS = [
  { id: 'open', label: 'OPEN', headerVariant: 'accent' },
  { id: 'in_progress', label: 'IN PROGRESS', headerVariant: 'primary' },
  { id: 'done', label: 'DONE', headerVariant: 'accent' },
];

function normalizeSaving(item) {
  const projObj = item?.project && typeof item.project === 'object' ? item.project : null;
  const projectId =
    projObj?.id || item.projectId || (typeof item.project === 'string' ? item.project : '');
  const projectName = projObj?.name || item.projectName || null;
  return {
    ...item,
    projectId,
    projectName,
  };
}

export function SavingsPage() {
  const { isMockMode } = useAuth();
  const { savings: mockSavings, setSavings: setMockSavings, projects: mockProjects } = useMockStore();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [projectId, setProjectId] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  const savingsQuery = useQuery({
    queryKey: ['savings', 'list'],
    queryFn: () => fetchSavings({ page: 1, limit: 100 }),
    enabled: !isMockMode,
  });

  const summaryQuery = useQuery({
    queryKey: ['savings', 'summary'],
    queryFn: fetchSavingsSummary,
    enabled: !isMockMode,
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'list'],
    queryFn: () => fetchProjects({ page: 1, limit: 100 }),
    enabled: !isMockMode,
  });

  const invalidateSavings = () => {
    queryClient.invalidateQueries({ queryKey: ['savings'] });
  };

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }) => (id ? updateSaving(id, payload) : createSaving(payload)),
    onSuccess: invalidateSavings,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteSaving(id),
    onSuccess: invalidateSavings,
  });

  const projects = isMockMode ? mockProjects : (projectsQuery.data?.items ?? []);
  const items = useMemo(() => {
    const raw = isMockMode ? mockSavings : (savingsQuery.data?.items ?? []);
    return raw.map(normalizeSaving);
  }, [isMockMode, mockSavings, savingsQuery.data]);

  const totals = useMemo(() => {
    if (!isMockMode && summaryQuery.data) {
      return summaryQuery.data;
    }
    const sum = (status) =>
      items
        .filter((s) => s.status === status)
        .reduce((acc, s) => acc + (s.estimatedMonthlySaving || 0), 0);
    const open = sum('open');
    const inProgress = sum('in_progress');
    const done = sum('done');
    return {
      open,
      inProgress,
      done,
      total: open + inProgress + done,
    };
  }, [isMockMode, summaryQuery.data, items]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setAmount('');
    setProjectId(projects[0]?.id || '');
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setTitle(item.title || '');
    setDescription(item.description || '');
    setAmount(String(item.estimatedMonthlySaving ?? ''));
    setProjectId(item.projectId || '');
    setFormErrors({});
    setModalOpen(true);
  };

  const moveStatus = async (id, nextStatus) => {
    if (isMockMode) {
      setMockSavings((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
      addToast({ title: 'Updated', message: 'Savings item status updated.', tone: 'success' });
      return;
    }

    try {
      await saveMutation.mutateAsync({ id, payload: { status: nextStatus } });
      addToast({ title: 'Updated', message: 'Savings item status updated.', tone: 'success' });
    } catch (err) {
      addToast({
        title: 'Update failed',
        message: err?.message || 'Unable to update status.',
        tone: 'danger',
      });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmedTitle = title.trim();
    const trimmedAmount = String(amount).trim();
    const parsedAmount = Number(trimmedAmount);

    if (!trimmedTitle) {
      nextErrors.title = 'Title is required';
    }
    if (!trimmedAmount || !Number.isFinite(parsedAmount) || parsedAmount < 0 || !/^\d+(\.\d{1,2})?$/.test(trimmedAmount)) {
      nextErrors.amount = 'Enter a non-negative INR amount (max 2 decimals)';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    if (isMockMode) {
      const proj = projects.find((p) => p.id === projectId);
      if (editing) {
        setMockSavings((prev) =>
          prev.map((s) =>
            s.id === editing.id
              ? {
                  ...s,
                  projectId: projectId || null,
                  projectName: proj?.name || null,
                  title: trimmedTitle,
                  description: description.trim(),
                  estimatedMonthlySaving: parsedAmount,
                }
              : s
          )
        );
        addToast({ title: 'Updated', message: 'Savings idea updated.', tone: 'success' });
      } else {
        setMockSavings((prev) => [
          {
            id: `sav-${Date.now()}`,
            projectId: projectId || null,
            projectName: proj?.name || null,
            title: trimmedTitle,
            description: description.trim(),
            estimatedMonthlySaving: parsedAmount,
            status: 'open',
          },
          ...prev,
        ]);
        addToast({ title: 'Added', message: 'Savings idea created.', tone: 'success' });
      }
      setModalOpen(false);
      return;
    }

    try {
      await saveMutation.mutateAsync({
        id: editing?.id,
        payload: {
          project: projectId || null,
          title: trimmedTitle,
          description: description.trim(),
          estimatedMonthlySaving: parsedAmount,
          ...(editing ? {} : { status: 'open' }),
        },
      });
      addToast({
        title: editing ? 'Updated' : 'Added',
        message: editing ? 'Savings idea updated.' : 'Savings idea created.',
        tone: 'success',
      });
      setModalOpen(false);
    } catch (err) {
      if (err?.status === 422 && Array.isArray(err.details)) {
        const mapped = {};
        let unmappedMessage = '';
        for (const issue of err.details) {
          if (issue.path === 'title') mapped.title = issue.message;
          else if (issue.path === 'estimatedMonthlySaving') mapped.amount = issue.message;
          else if (issue.path === 'description') mapped.description = issue.message;
          else if (issue.path === 'project') mapped.project = issue.message;
          else if (!unmappedMessage && issue.message) unmappedMessage = issue.message;
        }
        setFormErrors(mapped);
        if (Object.keys(mapped).length === 0) {
          addToast({
            title: 'Validation error',
            message: unmappedMessage || err?.message || 'Unable to save savings idea.',
            tone: 'danger',
          });
        }
      } else {
        addToast({
          title: 'Save failed',
          message: err?.message || 'Unable to save savings idea.',
          tone: 'danger',
        });
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    if (isMockMode) {
      setMockSavings((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setDeleteTarget(null);
      addToast({ title: 'Deleted', message: 'Savings idea removed.', tone: 'success' });
      return;
    }

    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      addToast({ title: 'Deleted', message: 'Savings idea removed.', tone: 'success' });
    } catch (err) {
      setDeleteTarget(null);
      addToast({
        title: 'Delete failed',
        message: err?.message || 'Unable to delete savings idea.',
        tone: 'danger',
      });
    }
  };

  const isLoadingPage = !isMockMode && (savingsQuery.isLoading || summaryQuery.isLoading);
  const isErrorPage = !isMockMode && (savingsQuery.isError || summaryQuery.isError);

  return (
    <>
      <PageStateFrame
        eyebrow="06 / CLOUD FINANCE"
      title="SAVINGS BOARD"
      subtitle="Find, track, and close opportunities to reduce monthly spend."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={savingsQuery.error?.message || summaryQuery.error?.message}
      onRetry={() => {
        savingsQuery.refetch();
        summaryQuery.refetch();
      }}
      isEmpty={!isLoadingPage && !isErrorPage && items.length === 0}
      emptyTitle="No savings ideas yet"
      emptyDescription="Capture right-sizing, reserved capacity, or idle cleanup ideas here."
      emptyActionLabel="Add Idea"
      onEmptyAction={openCreateModal}
      action={
        <Button
          variant="ghost"
          className="border-[3px] shadow-hard bg-surface"
          onClick={openCreateModal}
        >
          <Plus
            className="h-4 w-4"
            strokeWidth={2}
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          />
          <span>Add Idea</span>
        </Button>
      }
    >
      <Card title="ESTIMATED MONTHLY SAVINGS" headerVariant="accent">
        <div className="mono-num text-3xl sm:text-4xl font-semibold text-primary">
          {formatINR(totals.total)}
        </div>
        <p className="font-body text-sm text-text/85 mt-1">
          Across {items.length} ideas · {formatINR(totals.done)} already realized.
        </p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {COLUMNS.map((col) => {
          const colItems = items.filter((s) => s.status === col.id);
          return (
            <Card
              key={col.id}
              title={col.label}
              headerVariant={col.headerVariant}
              headerMeta={String(colItems.length).padStart(2, '0')}
              className="bg-surface-2"
            >
              <div className="flex flex-col gap-3">
                {colItems.length === 0 ? (
                  <p className="font-body italic text-sm text-text/70">No items in this column.</p>
                ) : (
                  colItems.map((item) => (
                    <div
                      key={item.id}
                      className="bg-surface border-[2px] border-border p-4 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-primary truncate">
                          {item.projectName || 'workspace-wide'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit ${item.title}`}
                            onClick={() => openEditModal(item)}
                          >
                            <Pencil
                              className="h-3.5 w-3.5"
                              strokeWidth={2}
                              strokeLinecap="square"
                              strokeLinejoin="miter"
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${item.title}`}
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-danger"
                              strokeWidth={2}
                              strokeLinecap="square"
                              strokeLinejoin="miter"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </div>
                      <h3 className="font-display font-black text-base uppercase text-text">
                        {item.title}
                      </h3>
                      <div className="mono-num text-lg font-semibold text-text">
                        {formatINR(item.estimatedMonthlySaving)} / MO
                      </div>
                      <p className="font-body text-sm text-text/80">{item.description}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {item.status === 'open' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="border-[3px] shadow-hard bg-surface"
                            disabled={saveMutation.isPending}
                            onClick={() => moveStatus(item.id, 'in_progress')}
                          >
                            Start Work
                          </Button>
                        )}
                        {item.status === 'in_progress' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="border-[3px] shadow-hard bg-surface"
                            disabled={saveMutation.isPending}
                            onClick={() => moveStatus(item.id, 'done')}
                          >
                            Mark Done
                          </Button>
                        )}
                        {item.status === 'done' && <Badge value="active" label="VERIFIED" />}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </PageStateFrame>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Savings Idea' : 'Add Savings Idea'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="saving-form"
              loading={saveMutation.isPending}
            >
              {editing ? 'Save changes' : 'Save idea'}
            </Button>
          </>
        }
      >
        <form id="saving-form" onSubmit={handleSave} noValidate className="flex flex-col gap-4">
          <Input
            label="Title"
            required
            value={title}
            error={formErrors.title}
            onChange={(e) => {
              setTitle(e.target.value);
              setFormErrors((p) => ({ ...p, title: '' }));
            }}
            placeholder="Rightsize idle NAT gateways"
          />
          <Select
            label="Project"
            value={projectId}
            error={formErrors.project}
            onChange={(e) => {
              setProjectId(e.target.value);
              setFormErrors((p) => ({ ...p, project: '' }));
            }}
            placeholder="Workspace-wide"
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Input
            label="Estimated Monthly Saving (INR)"
            type="number"
            step="0.01"
            min="0"
            required
            value={amount}
            error={formErrors.amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setFormErrors((p) => ({ ...p, amount: '' }));
            }}
            placeholder="15000"
          />
          <Textarea
            label="Description"
            value={description}
            error={formErrors.description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Savings Idea"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { deleteBudget, fetchBudgets, upsertBudget } from '../api/budgets';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, ConfirmDialog, Input, Progress, Select, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { getProjectSpendForMonth, useMockStore } from '../mocks/mock-data';
import { formatMonthShort, getCurrentUtcMonth, getRecentUtcMonths } from '../utils/date';
import { formatINR } from '../utils/format';

const MOCK_BUDGET_MONTHS = [
  { value: '2026-12', label: 'DEC 2026' },
  { value: '2026-11', label: 'NOV 2026' },
];

export function BudgetsPage() {
  const { user, isMockMode } = useAuth();
  const { projects, budgets: mockBudgets, setBudgets: setMockBudgets } = useMockStore();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [month, setMonth] = useState(() => (isMockMode ? '2026-12' : getCurrentUtcMonth()));
  const [editingId, setEditingId] = useState(null);
  const [draftAmount, setDraftAmount] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const isAdmin = user?.role === 'admin';

  const monthOptions = useMemo(
    () => (isMockMode ? MOCK_BUDGET_MONTHS : getRecentUtcMonths(6)),
    [isMockMode]
  );

  const budgetsQuery = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => fetchBudgets(month),
    enabled: !isMockMode,
  });

  const invalidateBudgetData = () => {
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['alerts'] });
  };

  const upsertMutation = useMutation({
    mutationFn: (payload) => upsertBudget(payload),
    onSuccess: invalidateBudgetData,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteBudget(id),
    onSuccess: invalidateBudgetData,
  });

  const rows = useMemo(() => {
    if (isMockMode) {
      return projects.map((proj, index) => {
        const bud = mockBudgets.find((b) => b.projectId === proj.id && b.month === month);
        const budgetAmt = bud?.budget ?? 0;
        const spent = getProjectSpendForMonth(proj, month);
        const burnPercent = budgetAmt > 0 ? (spent / budgetAmt) * 100 : 0;
        const status =
          budgetAmt <= 0 ? 'ok' : burnPercent >= 100 ? 'over' : burnPercent >= 80 ? 'warning' : 'ok';
        const healthLabel = status === 'over' ? 'OVER' : status === 'warning' ? 'NEAR' : 'HEALTHY';

        return {
          id: proj.id,
          budgetId: bud?.id ?? null,
          code: `PRJ-${String(index + 1).padStart(3, '0')}`,
          projectName: proj.name,
          budget: bud ? budgetAmt : null,
          spent,
          burnPercent,
          status,
          healthLabel,
        };
      });
    }

    return (budgetsQuery.data ?? []).map((item, index) => {
      const status = item.status || 'ok';
      const healthLabel = status === 'over' ? 'OVER' : status === 'warning' ? 'NEAR' : 'HEALTHY';
      return {
        id: item.project?.id,
        budgetId: item.id,
        code: `PRJ-${String(index + 1).padStart(3, '0')}`,
        projectName: item.project?.name || 'Project',
        budget: item.budget,
        spent: item.spent ?? 0,
        burnPercent: item.burnPercent ?? 0,
        status,
        healthLabel,
      };
    });
  }, [isMockMode, projects, mockBudgets, month, budgetsQuery.data]);

  const totalSpent = rows.reduce((sum, r) => sum + r.spent, 0);
  const totalBudget = rows.reduce((sum, r) => sum + (r.budget ?? 0), 0);
  const totalPercent = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const remaining = totalBudget - totalSpent;

  const saveInline = async (projectId, projectName) => {
    const trimmed = String(draftAmount).trim();
    const parsed = Number(trimmed);
    if (!trimmed || !Number.isFinite(parsed) || parsed < 0 || !/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      addToast({
        title: 'Invalid budget',
        message: 'Enter a non-negative INR amount (max 2 decimals).',
        tone: 'danger',
      });
      return;
    }

    if (isMockMode) {
      setMockBudgets((prev) => {
        const exists = prev.some((b) => b.projectId === projectId && b.month === month);
        if (exists) {
          return prev.map((b) =>
            b.projectId === projectId && b.month === month ? { ...b, budget: parsed } : b
          );
        }
        return [...prev, { id: `bud-${Date.now()}`, projectId, projectName, month, budget: parsed }];
      });
      setEditingId(null);
      addToast({ title: 'Budget saved', message: `${projectName} budget updated.`, tone: 'success' });
      return;
    }

    try {
      await upsertMutation.mutateAsync({ project: projectId, month, amount: parsed });
      setEditingId(null);
      addToast({ title: 'Budget saved', message: `${projectName} budget updated.`, tone: 'success' });
    } catch (err) {
      addToast({
        title: 'Save failed',
        message: err?.message || 'Unable to save budget.',
        tone: 'danger',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.budgetId) return;

    if (isMockMode) {
      setMockBudgets((prev) => prev.filter((b) => b.id !== deleteTarget.budgetId));
      setDeleteTarget(null);
      addToast({ title: 'Budget removed', message: 'Monthly limit cleared.', tone: 'success' });
      return;
    }

    try {
      await deleteMutation.mutateAsync(deleteTarget.budgetId);
      setDeleteTarget(null);
      addToast({ title: 'Budget removed', message: 'Monthly limit cleared.', tone: 'success' });
    } catch (err) {
      setDeleteTarget(null);
      addToast({
        title: 'Delete failed',
        message: err?.message || 'Unable to delete budget.',
        tone: 'danger',
      });
    }
  };

  const isLoadingPage = !isMockMode && budgetsQuery.isLoading;
  const isErrorPage = !isMockMode && budgetsQuery.isError;

  return (
    <PageStateFrame
      eyebrow="04 / CLOUD FINANCE"
      title="BUDGETS"
      subtitle="Set monthly limits and step in before costs run over."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={budgetsQuery.error?.message}
      onRetry={() => budgetsQuery.refetch()}
      isEmpty={!isLoadingPage && !isErrorPage && rows.length === 0}
      emptyTitle="No projects found"
      emptyDescription="Create a project first to assign monthly budget limits."
      action={
        <Select
          aria-label="Select budget month"
          value={month}
          onChange={(e) => {
            setMonth(e.target.value);
            setEditingId(null);
          }}
          options={monthOptions}
          className="w-36"
        />
      }
    >
      <div className="flex flex-col gap-6">
        <Card
          title="MONTHLY LIMITS"
          headerVariant="primary"
          headerMeta={`${formatMonthShort(month)} · INR`}
          noPadding
        >
          <div className="divide-y divide-border/25">
            {rows.map((row, idx) => (
              <div
                key={row.id}
                className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  idx % 2 === 1 ? 'bg-surface-2' : 'bg-surface'
                }`}
              >
                <div className="min-w-[160px]">
                  <div className="font-mono text-sm font-bold text-text">{row.projectName}</div>
                  <div className="font-mono text-xs uppercase text-text/70">
                    {row.code} / {row.healthLabel}
                  </div>
                </div>

                <div className="flex-1 max-w-md flex flex-col gap-2">
                  {editingId === row.id ? (
                    <form
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveInline(row.id, row.projectName);
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <Input
                        aria-label={`Budget amount for ${row.projectName}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={draftAmount}
                        onChange={(e) => setDraftAmount(e.target.value)}
                        className="w-40 text-right mono-num"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant="primary"
                        loading={upsertMutation.isPending}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <div className="mono-num text-sm font-semibold text-text">
                      {formatINR(row.spent)} <span className="text-text/60">/</span>{' '}
                      {row.budget !== null ? formatINR(row.budget) : 'Not set'}
                    </div>
                  )}
                  <Progress
                    value={row.burnPercent}
                    status={row.status}
                    segments={10}
                    label={`${row.projectName} burn`}
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Badge value={row.status} label={`${Math.round(row.burnPercent)}%`} />
                  {isAdmin && editingId !== row.id && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="border-[3px] shadow-hard bg-surface"
                        onClick={() => {
                          setEditingId(row.id);
                          setDraftAmount(row.budget !== null ? String(row.budget) : '');
                        }}
                      >
                        Edit Limit
                      </Button>
                      {row.budgetId && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${row.projectName} budget`}
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2
                            className="h-4 w-4 text-danger"
                            strokeWidth={2}
                            strokeLinecap="square"
                            strokeLinejoin="miter"
                            aria-hidden="true"
                          />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="WORKSPACE TOTAL" headerVariant="accent">
          <div className="mono-num text-2xl sm:text-3xl font-semibold text-primary">
            {formatINR(totalSpent)} <span className="text-text/50">/</span> {formatINR(totalBudget)}
          </div>
          <p className="font-body text-sm text-text/85 mt-2">
            {totalPercent.toFixed(1)}% used.{' '}
            {remaining >= 0
              ? `${formatINR(remaining)} remains across all projects.`
              : `${formatINR(Math.abs(remaining))} over total workspace budget.`}
          </p>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Monthly Budget"
        message={`Remove the ${month} budget cap for "${deleteTarget?.projectName}"?`}
        confirmLabel="Delete budget"
        loading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </PageStateFrame>
  );
}

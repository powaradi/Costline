import { useState } from 'react';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, Input, Progress, Select, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { getProjectSpendForMonth, useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

export function BudgetsPage() {
  const { user } = useAuth();
  const { projects, budgets, setBudgets } = useMockStore();
  const { addToast } = useToast();
  const [month, setMonth] = useState('2026-12');
  const [editingId, setEditingId] = useState(null);
  const [draftAmount, setDraftAmount] = useState('');

  const isAdmin = user?.role === 'admin';

  const rows = projects.map((proj, index) => {
    const bud = budgets.find((b) => b.projectId === proj.id && b.month === month);
    const budgetAmt = bud?.budget ?? 0;
    const spent = getProjectSpendForMonth(proj, month);
    const burnPercent = budgetAmt > 0 ? (spent / budgetAmt) * 100 : 0;
    const status =
      budgetAmt <= 0 ? 'ok' : burnPercent >= 100 ? 'over' : burnPercent >= 80 ? 'warning' : 'ok';
    const healthLabel = status === 'over' ? 'OVER' : status === 'warning' ? 'NEAR' : 'HEALTHY';

    return {
      id: proj.id,
      code: `PRJ-${String(index + 1).padStart(3, '0')}`,
      projectName: proj.name,
      budget: budgetAmt,
      spent,
      burnPercent,
      status,
      healthLabel,
    };
  });

  const totalSpent = rows.reduce((sum, r) => sum + r.spent, 0);
  const totalBudget = rows.reduce((sum, r) => sum + r.budget, 0);
  const totalPercent = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const remaining = totalBudget - totalSpent;

  const saveInline = (projectId, projectName) => {
    const parsed = Number(draftAmount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      addToast({ title: 'Invalid budget', message: 'Enter a non-negative amount.', tone: 'danger' });
      return;
    }
    setBudgets((prev) => {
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
  };

  return (
    <PageStateFrame
      eyebrow="04 / CLOUD FINANCE"
      title="BUDGETS"
      subtitle="Set monthly limits and step in before costs run over."
      isEmpty={rows.length === 0}
      action={
        <Select
          aria-label="Select budget month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={[
            { value: '2026-12', label: 'DEC 2026' },
            { value: '2026-11', label: 'NOV 2026' },
          ]}
          className="w-36"
        />
      }
    >
      <div className="flex flex-col gap-6">
        <Card
          title="MONTHLY LIMITS"
          headerVariant="primary"
          headerMeta={month === '2026-12' ? 'DEC 01-31 · INR' : 'NOV 01-30 · INR'}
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
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        aria-label={`Budget amount for ${row.projectName}`}
                        type="number"
                        value={draftAmount}
                        onChange={(e) => setDraftAmount(e.target.value)}
                        className="w-40 text-right mono-num"
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => saveInline(row.id, row.projectName)}
                      >
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="mono-num text-sm font-semibold text-text">
                      {formatINR(row.spent)} <span className="text-text/60">/</span>{' '}
                      {formatINR(row.budget)}
                    </div>
                  )}
                  <Progress
                    value={row.burnPercent}
                    status={row.status}
                    segments={10}
                    label={`${row.projectName} burn`}
                  />
                </div>

                <div className="flex items-center justify-end gap-3">
                  <Badge
                    value={row.status}
                    label={`${Math.round(row.burnPercent)}%`}
                  />
                  {isAdmin && editingId !== row.id && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="border-[3px] shadow-hard bg-surface"
                      onClick={() => {
                        setEditingId(row.id);
                        setDraftAmount(String(row.budget));
                      }}
                    >
                      Edit Limit
                    </Button>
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
    </PageStateFrame>
  );
}

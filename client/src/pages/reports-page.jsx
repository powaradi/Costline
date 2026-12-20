import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fetchAnalyticsSummary } from '../api/analytics';
import { fetchBudgets } from '../api/budgets';
import { fetchCosts } from '../api/costs';
import { downloadMonthlyReportCsv } from '../api/workspace';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Button, Card, Select, Table, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { getProjectSpendForMonth, useMockStore } from '../mocks/mock-data';
import {
  formatMonthLong,
  formatMonthShort,
  getCurrentUtcMonth,
  getMonthBoundsUtc,
  getRecentUtcMonths,
} from '../utils/date';
import { formatINR } from '../utils/format';

const MOCK_REPORT_MONTHS = [
  { value: '2026-12', label: 'DEC 2026' },
  { value: '2026-11', label: 'NOV 2026' },
];

export function ReportsPage() {
  const { user, isMockMode } = useAuth();
  const { workspace: mockWorkspace, costs: mockCosts, projects: mockProjects, budgets: mockBudgets } =
    useMockStore();
  const { addToast } = useToast();
  const [month, setMonth] = useState(() => (isMockMode ? '2026-12' : getCurrentUtcMonth()));
  const [downloading, setDownloading] = useState(false);

  const monthOptions = useMemo(
    () => (isMockMode ? MOCK_REPORT_MONTHS : getRecentUtcMonths(6)),
    [isMockMode]
  );

  const monthBounds = useMemo(() => getMonthBoundsUtc(month), [month]);

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary', month],
    queryFn: () => fetchAnalyticsSummary(month),
    enabled: !isMockMode,
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => fetchBudgets(month),
    enabled: !isMockMode,
  });

  const entriesQuery = useQuery({
    queryKey: ['costs', 'report', month],
    queryFn: () =>
      fetchCosts({
        from: monthBounds.from,
        to: monthBounds.to,
        page: 1,
        limit: 100,
        sort: '-date',
      }),
    enabled: !isMockMode,
  });

  const workspaceName = isMockMode
    ? mockWorkspace.name
    : (typeof user?.workspace === 'object' && user.workspace?.name) || 'Workspace';

  const entries = useMemo(() => {
    const raw = isMockMode
      ? mockCosts.filter((c) => c.date.startsWith(month))
      : (entriesQuery.data?.items ?? []);
    return raw.map((entry) => ({
      ...entry,
      projectName:
        (entry.project && typeof entry.project === 'object' ? entry.project.name : null) ||
        entry.projectName ||
        'Project',
    }));
  }, [isMockMode, mockCosts, month, entriesQuery.data]);

  const projectSummaryRows = useMemo(() => {
    if (isMockMode) {
      return mockProjects.map((proj) => {
        const budgetAmt =
          mockBudgets.find((b) => b.projectId === proj.id && b.month === month)?.budget ?? 0;
        const spent = getProjectSpendForMonth(proj, month);
        const pct = budgetAmt > 0 ? Math.round((spent / budgetAmt) * 100) : 0;
        return { id: proj.id, name: proj.name, spent, budget: budgetAmt, pct };
      });
    }

    return (budgetsQuery.data ?? []).map((item) => ({
      id: item.project?.id,
      name: item.project?.name || 'Project',
      spent: item.spent ?? 0,
      budget: item.budget ?? 0,
      pct: Math.round(item.burnPercent ?? 0),
    }));
  }, [isMockMode, mockProjects, mockBudgets, month, budgetsQuery.data]);

  const totalSpend = isMockMode
    ? mockProjects.reduce((sum, p) => sum + getProjectSpendForMonth(p, month), 0)
    : (summaryQuery.data?.monthToDate ?? 0);
  const totalLedgerEntries = isMockMode
    ? entries.length
    : (entriesQuery.data?.meta?.total ?? entries.length);

  const handleDownloadCsv = async () => {
    if (isMockMode) {
      const header = 'date,provider,service,project,environment,amount,notes';
      const rows = entries.map(
        (e) =>
          `${e.date},${e.provider},${e.service},${e.projectName},${e.environment},${e.amount.toFixed(2)},"${(e.notes || '').replaceAll('"', '""')}"`
      );
      const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `costline-report-${month}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      addToast({
        title: 'Exported',
        message: `Downloaded costline-report-${month}.csv`,
        tone: 'success',
      });
      return;
    }

    setDownloading(true);
    try {
      const blob = await downloadMonthlyReportCsv(month);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `costline-report-${month}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      addToast({
        title: 'Exported',
        message: `Downloaded costline-report-${month}.csv`,
        tone: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Export failed',
        message: err?.message || 'Unable to download monthly CSV.',
        tone: 'danger',
      });
    } finally {
      setDownloading(false);
    }
  };

  const monthTitle = formatMonthLong(month);
  const monthMeta = `${formatMonthShort(month)} · INR`;

  const isLoadingPage =
    !isMockMode && (summaryQuery.isLoading || budgetsQuery.isLoading || entriesQuery.isLoading);
  const isErrorPage =
    !isMockMode && (summaryQuery.isError || budgetsQuery.isError || entriesQuery.isError);

  return (
    <PageStateFrame
      eyebrow="07 / CLOUD FINANCE"
      title="MONTHLY REPORTS"
      subtitle="Review a month-end snapshot and share it with your team."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={
        summaryQuery.error?.message || budgetsQuery.error?.message || entriesQuery.error?.message
      }
      onRetry={() => {
        summaryQuery.refetch();
        budgetsQuery.refetch();
        entriesQuery.refetch();
      }}
      action={
        <Select
          aria-label="Report month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={monthOptions}
          className="w-36"
        />
      }
    >
      <Card title="REPORT PREVIEW" headerVariant="primary" headerMeta={monthMeta}>
        <div className="flex flex-col gap-3">
          <div className="font-mono text-xs uppercase tracking-wider text-primary">
            {workspaceName.toUpperCase()} / {monthTitle}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight">
            CLOUD SPEND SUMMARY
          </h2>
          <div className="mono-num text-3xl sm:text-4xl font-semibold text-primary">
            {formatINR(totalSpend)}
          </div>
          <p className="font-body text-sm text-text/85 pb-3 border-b-[2px] border-border">
            Total posted spend across {projectSummaryRows.length} active projects ·{' '}
            {totalLedgerEntries} ledger items.
          </p>

          <div className="divide-y divide-border/25 border-b-[2px] border-border">
            {projectSummaryRows.map((row, idx) => (
              <div
                key={row.id || row.name}
                className={`px-3 py-2.5 flex items-center justify-between gap-4 ${
                  idx % 2 === 1 ? 'bg-surface-2' : 'bg-surface'
                }`}
              >
                <span className="font-mono text-sm font-bold text-text">{row.name}</span>
                <span className="mono-num text-sm text-text">
                  {formatINR(row.spent)} <span className="text-text/60">/</span>{' '}
                  {formatINR(row.budget)} <span className="text-text/60">·</span>{' '}
                  <span className="font-semibold">{row.pct}%</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3 no-print">
        <Button variant="primary" loading={downloading} onClick={handleDownloadCsv}>
          <Download
            className="h-4 w-4"
            strokeWidth={2}
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          />
          <span>Download CSV</span>
        </Button>
        <Button
          variant="ghost"
          className="border-[3px] shadow-hard bg-surface"
          onClick={() => window.print()}
        >
          <Printer
            className="h-4 w-4"
            strokeWidth={2}
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          />
          <span>Print View</span>
        </Button>
      </div>

      {entries.length === 0 ? (
        <Card>
          <p className="font-body italic text-sm text-text/75">
            No cost entries recorded for {month}.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {!isMockMode && totalLedgerEntries > entries.length && (
            <p className="font-mono text-xs text-text/75">
              Showing first {entries.length} of {totalLedgerEntries} entries in preview. Download CSV
              to export all {totalLedgerEntries} rows.
            </p>
          )}
          <Table
            caption={`Monthly report entries for ${month}`}
            columns={[
              { key: 'date', label: 'Date' },
              { key: 'projectName', label: 'Project' },
              { key: 'provider', label: 'Provider' },
              { key: 'service', label: 'Service' },
              { key: 'environment', label: 'Env' },
              { key: 'amount', label: 'Amount', align: 'right', render: (r) => formatINR(r.amount) },
            ]}
            data={entries}
          />
        </div>
      )}
    </PageStateFrame>
  );
}

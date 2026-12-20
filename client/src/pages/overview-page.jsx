import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { acknowledgeAlertById, fetchAlerts } from '../api/alerts';
import {
  fetchAnalyticsBreakdown,
  fetchAnalyticsSummary,
  fetchAnalyticsTopDrivers,
  fetchAnalyticsTrend,
} from '../api/analytics';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, Select, StatCard, Tabs, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import {
  getProjectSpendForMonth,
  MOCK_DAILY_DEC,
  MOCK_TOP_DRIVERS,
  MOCK_TREND_6M,
  useMockStore,
} from '../mocks/mock-data';
import {
  formatMonthLong,
  getCurrentUtcMonth,
  getMonthBoundsUtc,
  getRecentUtcMonths,
} from '../utils/date';
import { formatCompactINR, formatINR } from '../utils/format';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border-[2px] border-border shadow-hard-sm px-3 py-2">
      <p className="font-mono text-xs font-semibold uppercase text-text">{label}</p>
      <p className="mono-num text-sm font-semibold text-primary mt-0.5">
        {formatINR(payload[0].value)}
      </p>
    </div>
  );
}

const MOCK_MONTH_OPTIONS = [
  { value: '2026-12', label: 'DEC 2026' },
  { value: '2026-11', label: 'NOV 2026' },
  { value: '2026-10', label: 'OCT 2026' },
];

export function OverviewPage() {
  const { isMockMode } = useAuth();
  const { projects, costs, budgets, alerts: mockAlerts, openAlertsCount: mockAlertsCount, acknowledgeAlert: mockAcknowledge } =
    useMockStore();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();

  const [month, setMonth] = useState(() => (isMockMode ? '2026-12' : getCurrentUtcMonth()));
  const [breakdownBy, setBreakdownBy] = useState('provider');

  const monthOptions = useMemo(
    () => (isMockMode ? MOCK_MONTH_OPTIONS : getRecentUtcMonths(6)),
    [isMockMode]
  );

  const monthBounds = useMemo(() => getMonthBoundsUtc(month), [month]);

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary', month],
    queryFn: () => fetchAnalyticsSummary(month),
    enabled: !isMockMode,
  });

  const trendQuery = useQuery({
    queryKey: ['analytics', 'trend', month],
    queryFn: () => fetchAnalyticsTrend({ months: 6, month }),
    enabled: !isMockMode,
  });

  const breakdownQuery = useQuery({
    queryKey: ['analytics', 'breakdown', month, breakdownBy],
    queryFn: () =>
      fetchAnalyticsBreakdown({
        by: breakdownBy,
        from: monthBounds.from,
        to: monthBounds.to,
      }),
    enabled: !isMockMode,
  });

  const topDriversQuery = useQuery({
    queryKey: ['analytics', 'top-drivers', month],
    queryFn: () => fetchAnalyticsTopDrivers({ month, limit: 5 }),
    enabled: !isMockMode,
  });

  const openAlertsQuery = useQuery({
    queryKey: ['alerts', 'overview-open'],
    queryFn: () => fetchAlerts({ status: 'open', page: 1, limit: 5 }),
    enabled: !isMockMode,
  });

  const ackMutation = useMutation({
    mutationFn: (id) => acknowledgeAlertById(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  // Mock calculations (used only when VITE_USE_MOCKS=true)
  const mockMonthSpend = useMemo(
    () => projects.reduce((sum, p) => sum + getProjectSpendForMonth(p, month), 0),
    [projects, month]
  );
  const mockTotalBudget = useMemo(
    () => budgets.filter((b) => b.month === month).reduce((sum, b) => sum + b.budget, 0),
    [budgets, month]
  );
  const mockBreakdownRows = useMemo(() => {
    if (!isMockMode) return [];
    const groups = new Map();
    const scopedCosts = costs.filter((entry) => entry.date.startsWith(month));
    for (const entry of scopedCosts) {
      const key =
        breakdownBy === 'project'
          ? entry.projectName
          : breakdownBy === 'service'
            ? entry.service
            : breakdownBy === 'environment'
              ? entry.environment
              : entry.provider;
      groups.set(key, (groups.get(key) || 0) + entry.amount);
    }
    const grand = Array.from(groups.values()).reduce((s, v) => s + v, 0);
    return Array.from(groups.entries())
      .map(([label, totalAmount]) => ({
        key: label,
        label,
        totalAmount,
        percent: grand > 0 ? (totalAmount / grand) * 100 : 0,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);
  }, [isMockMode, costs, breakdownBy, month]);

  const totalMonthSpend = isMockMode ? mockMonthSpend : (summaryQuery.data?.monthToDate ?? 0);
  const changePercent = isMockMode ? 12.5 : summaryQuery.data?.changePercent;
  const totalBudget = isMockMode ? mockTotalBudget : (summaryQuery.data?.totalBudget ?? 0);
  const burnPercent = isMockMode
    ? totalBudget > 0
      ? (totalMonthSpend / totalBudget) * 100
      : 0
    : (summaryQuery.data?.burnPercent ?? 0);
  const forecastAmount = isMockMode
    ? month === '2026-12'
      ? (totalMonthSpend / 19) * 31
      : totalMonthSpend
    : (summaryQuery.data?.forecast ?? 0);
  const dailyBudgetLine = totalBudget > 0 ? totalBudget / monthBounds.daysInMonth : 0;

  const monthlyTrend = isMockMode ? MOCK_TREND_6M : (trendQuery.data?.monthly ?? []);
  const dailyTrend = isMockMode ? MOCK_DAILY_DEC : (trendQuery.data?.daily ?? []);
  const breakdownRows = isMockMode ? mockBreakdownRows : (breakdownQuery.data ?? []);
  const topDrivers = isMockMode ? MOCK_TOP_DRIVERS : (topDriversQuery.data ?? []);

  const openAlerts = useMemo(() => {
    const raw = isMockMode
      ? mockAlerts.filter((a) => a.status === 'open')
      : (openAlertsQuery.data?.items ?? []);
    return raw.map((a) => ({
      ...a,
      projectName:
        (a.project && typeof a.project === 'object' ? a.project.name : null) ||
        a.projectName ||
        'Project',
    }));
  }, [isMockMode, mockAlerts, openAlertsQuery.data]);

  const openAlertsCount = isMockMode
    ? mockAlertsCount
    : (openAlertsQuery.data?.meta?.total ?? openAlerts.length);
  const highSeverityCount = openAlerts.filter((a) => a.severity === 'critical').length;
  const chartAnimMs = reducedMotion ? 0 : 200;

  const isLoadingPage = !isMockMode && (summaryQuery.isLoading || trendQuery.isLoading);
  const isErrorPage =
    !isMockMode &&
    (summaryQuery.isError ||
      trendQuery.isError ||
      breakdownQuery.isError ||
      topDriversQuery.isError ||
      openAlertsQuery.isError);
  const pageErrorMessage =
    summaryQuery.error?.message ||
    trendQuery.error?.message ||
    breakdownQuery.error?.message ||
    topDriversQuery.error?.message ||
    openAlertsQuery.error?.message;

  const handleAcknowledge = async (alert) => {
    if (isMockMode) {
      mockAcknowledge(alert.id);
      addToast({
        title: 'Alert acknowledged',
        message: `${alert.projectName} alert moved to Acknowledged.`,
        tone: 'success',
      });
      return;
    }

    try {
      await ackMutation.mutateAsync(alert.id);
      addToast({
        title: 'Alert acknowledged',
        message: `${alert.projectName} alert moved to Acknowledged.`,
        tone: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Update failed',
        message: err?.message || 'Unable to acknowledge alert.',
        tone: 'danger',
      });
    }
  };

  return (
    <PageStateFrame
      eyebrow="01 / CLOUD FINANCE"
      title="WORKSPACE PULSE"
      subtitle="Track cloud spend, budget pressure, and what needs your attention."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={pageErrorMessage}
      onRetry={() => {
        summaryQuery.refetch();
        trendQuery.refetch();
        breakdownQuery.refetch();
        topDriversQuery.refetch();
        openAlertsQuery.refetch();
      }}
      action={
        <Select
          aria-label="Select month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={monthOptions}
          className="w-36 bg-surface border-[3px] shadow-hard-sm font-display font-black uppercase"
        />
      }
    >
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Month-to-date"
          numericValue={totalMonthSpend}
          formatValue={(v) => formatINR(v)}
          valueColor="primary"
          changePercent={typeof changePercent === 'number' ? changePercent : undefined}
          caption={`Selected month ${month}`}
        />
        <StatCard
          label="Forecast"
          numericValue={forecastAmount}
          formatValue={(v) => formatINR(v)}
          caption={`End of ${month} projection`}
        />
        <StatCard
          label="Budget Burn"
          fillVariant="accent"
          numericValue={burnPercent}
          formatValue={(v) => `${v.toFixed(1)}%`}
          caption={`of ${formatINR(totalBudget)}`}
        />
        <StatCard
          label="Open Alerts"
          numericValue={openAlertsCount}
          formatValue={(v) => String(Math.round(v)).padStart(2, '0')}
          caption={`${highSeverityCount} high severity`}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card title="6-Month Spend" headerVariant="primary" headerMeta="INR">
          <p className="font-mono text-[0.7rem] uppercase text-text/75 mb-3">
            TRAILING 6 MONTHS · POSTED SPEND
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend}>
                <CartesianGrid stroke="var(--border)" strokeOpacity={0.2} vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={(m) => m.slice(5)}
                  tick={{ fontFamily: 'IBM Plex Mono', fontSize: 11, fill: 'var(--text)' }}
                  stroke="var(--border)"
                />
                <YAxis
                  tickFormatter={formatCompactINR}
                  tick={{ fontFamily: 'IBM Plex Mono', fontSize: 11, fill: 'var(--text)' }}
                  stroke="var(--border)"
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="totalAmount"
                  stroke="var(--border)"
                  strokeWidth={2}
                  animationDuration={chartAnimMs}
                >
                  {monthlyTrend.map((entry, idx) => (
                    <Cell
                      key={entry.month}
                      fill={idx === monthlyTrend.length - 1 ? 'var(--accent)' : 'var(--primary)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Daily Spend" headerVariant="accent" headerMeta="INR">
          <p className="font-mono text-[0.7rem] uppercase text-text/75 mb-3">
            DAILY LEDGER / — DAILY PACE {formatINR(dailyBudgetLine)}
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyTrend}>
                <CartesianGrid stroke="var(--border)" strokeOpacity={0.2} vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => d.slice(8)}
                  tick={{ fontFamily: 'IBM Plex Mono', fontSize: 11, fill: 'var(--text)' }}
                  stroke="var(--border)"
                />
                <YAxis
                  tickFormatter={formatCompactINR}
                  tick={{ fontFamily: 'IBM Plex Mono', fontSize: 11, fill: 'var(--text)' }}
                  stroke="var(--border)"
                />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine
                  y={dailyBudgetLine}
                  stroke="var(--accent)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
                <Line
                  type="linear"
                  dataKey="totalAmount"
                  stroke="var(--primary)"
                  strokeWidth={3}
                  strokeLinecap="square"
                  dot={{ r: 3, fill: 'var(--accent)', stroke: 'var(--border)', strokeWidth: 2 }}
                  animationDuration={chartAnimMs}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Breakdown + Needs Attention */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card title="Spend Breakdown" headerVariant="accent" className="xl:col-span-7">
          <Tabs
            ariaLabel="Breakdown dimension"
            activeTab={breakdownBy}
            onChange={setBreakdownBy}
            className="mb-4"
            tabs={[
              { id: 'provider', label: 'Provider' },
              { id: 'service', label: 'Service' },
              { id: 'project', label: 'Project' },
              { id: 'environment', label: 'Environment' },
            ]}
          />
          {breakdownRows.length === 0 ? (
            <p className="font-body italic text-sm text-text/75">
              No spend recorded for {month}.
            </p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {breakdownRows.map((row) => (
                <div key={row.key || row.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display font-black text-sm">{row.label}</span>
                    <span className="mono-num text-sm">{formatINR(row.totalAmount)}</span>
                  </div>
                  <div className="h-3 w-full bg-surface-2 border border-border overflow-hidden">
                    <div
                      className="h-full bg-primary border-r border-border"
                      style={{ width: `${Math.max(4, row.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Needs Attention"
          headerVariant="accent"
          headerMeta={`${String(openAlertsCount).padStart(2, '0')} OPEN`}
          action={
            <Link to="/app/alerts" className="font-mono text-xs font-semibold underline">
              View all
            </Link>
          }
          className="xl:col-span-5"
        >
          {openAlerts.length === 0 ? (
            <p className="font-body italic text-base text-text/80">
              All budget and spike alerts have been acknowledged.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {openAlerts.map((alert) => (
                <li
                  key={alert.id}
                  className="border-[2px] border-border bg-surface-2 p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      value={alert.severity}
                      label={alert.severity === 'critical' ? 'HIGH' : 'WARN'}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={ackMutation.isPending}
                      onClick={() => handleAcknowledge(alert)}
                    >
                      Acknowledge
                    </Button>
                  </div>
                  <p className="font-display font-black text-sm">{alert.projectName}</p>
                  <p className="font-body text-sm text-text/85">{alert.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Top 5 Cost Drivers */}
      <Card
        title="Top 5 Cost Drivers"
        headerVariant="primary"
        headerMeta={formatMonthLong(month)}
        noPadding
      >
        {topDrivers.length === 0 ? (
          <p className="p-4 font-body italic text-sm text-text/75">
            No cost drivers recorded for {month}.
          </p>
        ) : (
          <div className="divide-y divide-border/30">
            {topDrivers.map((driver, idx) => {
              const projectName =
                (driver.project && typeof driver.project === 'object' ? driver.project.name : null) ||
                driver.project ||
                'Project';
              return (
                <div
                  key={`${driver.provider}-${driver.service}-${projectName}-${idx}`}
                  className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:grid sm:grid-cols-12 ${
                    idx % 2 === 1 ? 'bg-surface-2/60' : 'bg-surface'
                  }`}
                >
                  <span className="font-mono text-xs font-medium text-primary sm:col-span-1">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-display font-black text-sm truncate sm:col-span-3">
                    {driver.service}
                  </span>
                  <span className="font-mono text-xs sm:col-span-2">{driver.provider}</span>
                  <span className="font-mono text-xs text-text/85 truncate sm:col-span-3">
                    {projectName}
                  </span>
                  <span className="text-right mono-num text-sm font-medium ml-auto sm:ml-0 sm:col-span-3">
                    {formatINR(driver.totalAmount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </PageStateFrame>
  );
}

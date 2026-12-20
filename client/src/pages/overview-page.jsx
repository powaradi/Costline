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
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, Select, StatCard, Tabs, useToast } from '../components/ui';
import { useReducedMotion } from '../hooks/use-reduced-motion';
import {
  getProjectSpendForMonth,
  MOCK_DAILY_DEC,
  MOCK_TOP_DRIVERS,
  MOCK_TREND_6M,
  useMockStore,
} from '../mocks/mock-data';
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

export function OverviewPage() {
  const { projects, costs, budgets, alerts, openAlertsCount, acknowledgeAlert } = useMockStore();
  const { addToast } = useToast();
  const reducedMotion = useReducedMotion();
  const [month, setMonth] = useState('2026-12');
  const [breakdownBy, setBreakdownBy] = useState('provider');

  const totalMonthSpend = useMemo(
    () => projects.reduce((sum, p) => sum + getProjectSpendForMonth(p, month), 0),
    [projects, month]
  );
  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.month === month),
    [budgets, month]
  );
  const totalBudget = useMemo(
    () => monthBudgets.reduce((sum, b) => sum + b.budget, 0),
    [monthBudgets]
  );
  const burnPercent = totalBudget > 0 ? (totalMonthSpend / totalBudget) * 100 : 0;
  const forecastAmount = month === '2026-12' ? (totalMonthSpend / 19) * 31 : totalMonthSpend;
  const dailyBudgetLine = totalBudget > 0 ? totalBudget / 31 : 0;

  const breakdownRows = useMemo(() => {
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
        label,
        totalAmount,
        percent: grand > 0 ? (totalAmount / grand) * 100 : 0,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);
  }, [costs, breakdownBy, month]);

  const openAlerts = alerts.filter((a) => a.status === 'open');
  const highSeverityCount = openAlerts.filter((a) => a.severity === 'critical').length;
  const chartAnimMs = reducedMotion ? 0 : 200;

  return (
    <PageStateFrame
      eyebrow="01 / CLOUD FINANCE"
      title="WORKSPACE PULSE"
      subtitle="Track cloud spend, budget pressure, and what needs your attention."
      action={
        <Select
          aria-label="Select month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={[
            { value: '2026-12', label: 'DEC 2026' },
            { value: '2026-11', label: 'NOV 2026' },
            { value: '2026-10', label: 'OCT 2026' },
          ]}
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
          changePercent={12.5}
          caption={`Selected month ${month}`}
        />
        <StatCard
          label="Forecast"
          numericValue={forecastAmount}
          formatValue={(v) => formatINR(v)}
          caption={month === '2026-12' ? 'Dec 31 projection' : `Closed ${month} total`}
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
            JUL–DEC 2026 · POSTED SPEND
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MOCK_TREND_6M}>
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
                  {MOCK_TREND_6M.map((entry, idx) => (
                    <Cell
                      key={entry.month}
                      fill={idx === MOCK_TREND_6M.length - 1 ? 'var(--accent)' : 'var(--primary)'}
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
              <LineChart data={MOCK_DAILY_DEC}>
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
          <div className="flex flex-col gap-3.5">
            {breakdownRows.map((row) => (
              <div key={row.label} className="flex flex-col gap-1">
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
        </Card>

        <Card
          title="Needs Attention"
          headerVariant="accent"
          headerMeta={`${String(openAlerts.length).padStart(2, '0')} OPEN`}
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
                      onClick={() => {
                        acknowledgeAlert(alert.id);
                        addToast({
                          title: 'Alert acknowledged',
                          message: `${alert.projectName} alert moved to Acknowledged.`,
                          tone: 'success',
                        });
                      }}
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
        headerMeta="DECEMBER 2026"
        noPadding
      >
        <div className="divide-y divide-border/30">
          {MOCK_TOP_DRIVERS.map((driver, idx) => (
            <div
              key={`${driver.provider}-${driver.service}-${driver.project}`}
              className={`grid grid-cols-12 items-center gap-2 px-4 py-3 ${
                idx % 2 === 1 ? 'bg-surface-2/60' : 'bg-surface'
              }`}
            >
              <span className="col-span-1 font-mono text-xs font-medium text-primary">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="col-span-3 font-display font-black text-sm">{driver.service}</span>
              <span className="col-span-2 font-mono text-xs">{driver.provider}</span>
              <span className="col-span-3 font-mono text-xs text-text/85">{driver.project}</span>
              <span className="col-span-3 text-right mono-num text-sm font-medium">
                {formatINR(driver.totalAmount)}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </PageStateFrame>
  );
}

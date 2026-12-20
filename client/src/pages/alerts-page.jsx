import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, Select, Tabs, useToast } from '../components/ui';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

export function AlertsPage() {
  const { alerts, acknowledgeAlert } = useMockStore();
  const { addToast } = useToast();
  const [statusTab, setStatusTab] = useState('open');
  const [typeFilter, setTypeFilter] = useState('');

  const openCount = alerts.filter((a) => a.status === 'open').length;
  const ackCount = alerts.filter((a) => a.status === 'acknowledged').length;

  const visible = useMemo(
    () =>
      alerts.filter((a) => {
        if (a.status !== statusTab) return false;
        if (typeFilter && a.type !== typeFilter) return false;
        return true;
      }),
    [alerts, statusTab, typeFilter]
  );

  return (
    <PageStateFrame
      eyebrow="05 / CLOUD FINANCE"
      title="ALERTS"
      subtitle="Review spikes and threshold breaches across your workspace."
      isEmpty={visible.length === 0}
      emptyTitle={`No ${statusTab} alerts`}
      emptyDescription="Threshold breaches and daily cost spikes will appear here automatically."
      action={
        <Link
          to="/app/settings"
          className="inline-flex items-center justify-center min-h-[44px] px-4 font-display text-sm uppercase tracking-wide bg-surface text-text border-[3px] border-border shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 transition-transform duration-150"
        >
          RULES
        </Link>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          ariaLabel="Alert status tabs"
          activeTab={statusTab}
          onChange={setStatusTab}
          tabs={[
            { id: 'open', label: 'Open', count: openCount },
            { id: 'acknowledged', label: 'Acknowledged', count: ackCount },
          ]}
        />
        <Select
          aria-label="Filter by alert type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          placeholder="All types"
          options={[
            { value: 'spike', label: 'Daily Spike' },
            { value: 'budget_100', label: 'Budget 100%' },
            { value: 'budget_80', label: 'Budget 80%' },
          ]}
          className="w-48"
        />
      </div>

      <Card title="ALERT QUEUE" headerVariant="primary" headerMeta="DECEMBER 2026" noPadding>
        <div className="divide-y divide-border/25">
          {visible.map((alert, idx) => (
            <div
              key={alert.id}
              className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                idx % 2 === 1 ? 'bg-surface-2' : 'bg-surface'
              }`}
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge value={alert.severity} />
                  <span className="font-mono text-xs uppercase text-text/75">
                    {alert.day || alert.month} · {alert.projectName}
                  </span>
                </div>
                <h2 className="font-display text-base font-black text-text">
                  {alert.type === 'spike'
                    ? `Spend spike on ${alert.projectName}`
                    : `${alert.projectName} crossed budget threshold`}
                </h2>
                <p className="font-body text-sm text-text/85">{alert.message}</p>
                {typeof alert.amount === 'number' && (
                  <div className="mono-num text-sm font-semibold text-primary">
                    {formatINR(alert.amount)}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link to={`/app/costs?project=${alert.projectId}`}>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="border-[3px] shadow-hard bg-surface"
                  >
                    Inspect Costs
                  </Button>
                </Link>
                {alert.status === 'open' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="border-[3px] shadow-hard bg-surface"
                    onClick={() => {
                      acknowledgeAlert(alert.id);
                      addToast({
                        title: 'Acknowledged',
                        message: `${alert.projectName} alert marked acknowledged.`,
                        tone: 'success',
                      });
                    }}
                  >
                    Acknowledge
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </PageStateFrame>
  );
}

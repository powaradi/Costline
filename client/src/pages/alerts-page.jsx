import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { acknowledgeAlertById, fetchAlerts } from '../api/alerts';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, EmptyState, Select, Tabs, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

function normalizeAlert(alert) {
  const projectObj = alert?.project && typeof alert.project === 'object' ? alert.project : null;
  const projectId = projectObj?.id || alert.projectId || (typeof alert.project === 'string' ? alert.project : '');
  const projectName = projectObj?.name || alert.projectName || 'Project';
  const amount =
    typeof alert.amount === 'number'
      ? alert.amount
      : typeof alert.meta?.dayTotal === 'number'
        ? alert.meta.dayTotal
        : typeof alert.meta?.spent === 'number'
          ? alert.meta.spent
          : undefined;
  return {
    ...alert,
    projectId,
    projectName,
    amount,
  };
}

export function AlertsPage() {
  const { isMockMode } = useAuth();
  const { alerts: mockAlerts, acknowledgeAlert: mockAcknowledge } = useMockStore();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('open');
  const [typeFilter, setTypeFilter] = useState('');

  const alertsListQuery = useQuery({
    queryKey: ['alerts', 'list', statusTab, typeFilter],
    queryFn: () =>
      fetchAlerts({
        status: statusTab,
        type: typeFilter || undefined,
        page: 1,
        limit: 50,
      }),
    enabled: !isMockMode,
  });

  const openCountQuery = useQuery({
    queryKey: ['alerts', 'tab-count', 'open'],
    queryFn: () => fetchAlerts({ status: 'open', page: 1, limit: 1 }),
    enabled: !isMockMode,
  });

  const ackCountQuery = useQuery({
    queryKey: ['alerts', 'tab-count', 'acknowledged'],
    queryFn: () => fetchAlerts({ status: 'acknowledged', page: 1, limit: 1 }),
    enabled: !isMockMode,
  });

  const ackMutation = useMutation({
    mutationFn: (id) => acknowledgeAlertById(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const openCount = isMockMode
    ? mockAlerts.filter((a) => a.status === 'open').length
    : (openCountQuery.data?.meta?.total ?? 0);
  const ackCount = isMockMode
    ? mockAlerts.filter((a) => a.status === 'acknowledged').length
    : (ackCountQuery.data?.meta?.total ?? 0);

  const visible = useMemo(() => {
    const raw = isMockMode
      ? mockAlerts.filter((a) => {
          if (a.status !== statusTab) return false;
          if (typeFilter && a.type !== typeFilter) return false;
          return true;
        })
      : (alertsListQuery.data?.items ?? []);
    return raw.map(normalizeAlert);
  }, [isMockMode, mockAlerts, statusTab, typeFilter, alertsListQuery.data]);

  const handleAcknowledge = async (alert) => {
    if (isMockMode) {
      mockAcknowledge(alert.id);
      addToast({
        title: 'Acknowledged',
        message: `${alert.projectName} alert marked acknowledged.`,
        tone: 'success',
      });
      return;
    }

    try {
      await ackMutation.mutateAsync(alert.id);
      addToast({
        title: 'Acknowledged',
        message: `${alert.projectName} alert marked acknowledged.`,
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

  const isLoadingPage = !isMockMode && alertsListQuery.isLoading;
  const countsLoading = !isMockMode && (openCountQuery.isLoading || ackCountQuery.isLoading);
  const countsError = !isMockMode && (openCountQuery.isError || ackCountQuery.isError);
  const isErrorPage = !isMockMode && alertsListQuery.isError;
  const allAlertsEmpty =
    !isLoadingPage &&
    !countsLoading &&
    !isErrorPage &&
    !countsError &&
    visible.length === 0 &&
    openCount === 0 &&
    ackCount === 0 &&
    !typeFilter;

  return (
    <PageStateFrame
      eyebrow="05 / CLOUD FINANCE"
      title="ALERTS"
      subtitle="Review spikes and threshold breaches across your workspace."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={alertsListQuery.error?.message}
      onRetry={() => {
        alertsListQuery.refetch();
        openCountQuery.refetch();
        ackCountQuery.refetch();
      }}
      isEmpty={allAlertsEmpty}
      emptyTitle="No alerts yet"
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

      {visible.length === 0 ? (
        <EmptyState
          title={`No ${statusTab} alerts`}
          description={
            typeFilter
              ? 'No alerts match the selected alert type.'
              : 'Threshold breaches and daily cost spikes will appear here automatically.'
          }
          actionLabel={typeFilter ? 'Clear type filter' : undefined}
          onAction={typeFilter ? () => setTypeFilter('') : undefined}
        />
      ) : (
        <Card title="ALERT QUEUE" headerVariant="primary" headerMeta={statusTab.toUpperCase()} noPadding>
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
                      disabled={ackMutation.isPending}
                      onClick={() => handleAcknowledge(alert)}
                    >
                      Acknowledge
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </PageStateFrame>
  );
}

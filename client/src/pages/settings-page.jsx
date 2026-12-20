import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  fetchWorkspaceSettings,
  resetDemoDataApi,
  seedDemoData,
  updateWorkspaceSettings,
} from '../api/workspace';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Button, Card, ConfirmDialog, Input, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useTheme } from '../hooks/use-theme';
import { useMockStore } from '../mocks/mock-data';

export function SettingsPage() {
  const { user, isMockMode } = useAuth();
  const { workspace, setWorkspace, loadDemoData, resetDemoData } = useMockStore();
  const { preference, setTheme } = useTheme();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const resolvedWorkspaceName = isMockMode
    ? workspace.name
    : (typeof user?.workspace === 'object' && user.workspace?.name) || 'Workspace';

  const settingsQuery = useQuery({
    queryKey: ['workspace', 'settings'],
    queryFn: fetchWorkspaceSettings,
    enabled: !isMockMode,
  });

  const [wsName, setWsName] = useState(resolvedWorkspaceName);
  const [multiplier, setMultiplier] = useState(String(workspace.spikeAlertMultiplier));
  const [minAmount, setMinAmount] = useState(String(workspace.spikeAlertMinimumAmount));
  const [errors, setErrors] = useState({});
  const [resetOpen, setResetOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setWsName(resolvedWorkspaceName);
    if (isMockMode) {
      setMultiplier(String(workspace.spikeAlertMultiplier));
      setMinAmount(String(workspace.spikeAlertMinimumAmount));
    } else if (settingsQuery.data) {
      setMultiplier(String(settingsQuery.data.spikeAlertMultiplier ?? 2));
      setMinAmount(String(settingsQuery.data.spikeAlertMinimumAmount ?? 1847.85));
    }
    setErrors({});
  }, [resolvedWorkspaceName, isMockMode, workspace, settingsQuery.data]);

  const updateSettingsMutation = useMutation({
    mutationFn: (payload) => updateWorkspaceSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });

  const seedDemoMutation = useMutation({
    mutationFn: seedDemoData,
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });

  const resetDemoMutation = useMutation({
    mutationFn: resetDemoDataApi,
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmedName = wsName.trim();
    const parsedMultiplier = Number(multiplier);
    const trimmedMin = String(minAmount).trim();
    const parsedMin = Number(trimmedMin);

    if (isMockMode && !trimmedName) {
      nextErrors.wsName = 'Workspace name is required';
    }
    if (!Number.isFinite(parsedMultiplier) || parsedMultiplier < 1 || parsedMultiplier > 20) {
      nextErrors.multiplier = 'Enter a multiplier between 1 and 20';
    }
    if (
      trimmedMin === '' ||
      !Number.isFinite(parsedMin) ||
      parsedMin < 0 ||
      !/^\d+(\.\d{1,2})?$/.test(trimmedMin)
    ) {
      nextErrors.minAmount = 'Enter an amount of 0 INR or higher (max 2 decimals)';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      addToast({ title: 'Invalid settings', message: 'Fix highlighted fields.', tone: 'danger' });
      return;
    }

    setErrors({});

    if (isMockMode) {
      setWorkspace((prev) => ({
        ...prev,
        name: trimmedName,
        spikeAlertMultiplier: parsedMultiplier,
        spikeAlertMinimumAmount: parsedMin,
      }));
      addToast({ title: 'Saved', message: 'Workspace & spike settings updated.', tone: 'success' });
      return;
    }

    try {
      await updateSettingsMutation.mutateAsync({
        spikeAlertMultiplier: parsedMultiplier,
        spikeAlertMinimumAmount: parsedMin,
      });
      addToast({ title: 'Saved', message: 'Workspace spike rules updated.', tone: 'success' });
    } catch (err) {
      if (err?.status === 422 && Array.isArray(err.details)) {
        const mapped = {};
        let unmappedMessage = '';
        for (const issue of err.details) {
          if (issue.path === 'spikeAlertMultiplier') mapped.multiplier = issue.message;
          else if (issue.path === 'spikeAlertMinimumAmount') mapped.minAmount = issue.message;
          else if (!unmappedMessage && issue.message) unmappedMessage = issue.message;
        }
        setErrors(mapped);
        if (Object.keys(mapped).length === 0) {
          addToast({
            title: 'Save failed',
            message: unmappedMessage || err?.message || 'Unable to update workspace settings.',
            tone: 'danger',
          });
        }
      } else {
        addToast({
          title: 'Save failed',
          message: err?.message || 'Unable to update workspace settings.',
          tone: 'danger',
        });
      }
    }
  };

  const handleLoadDemo = async () => {
    if (isMockMode) {
      loadDemoData();
      addToast({
        title: 'Demo data loaded',
        message: 'Seeded 3 projects, budgets, alerts, and savings.',
        tone: 'success',
      });
      return;
    }

    try {
      const result = await seedDemoMutation.mutateAsync();
      addToast({
        title: 'Demo data loaded',
        message: `Seeded ${result?.entriesCreated ?? 0} cost entries across ${result?.projects?.length ?? 3} projects.`,
        tone: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Seed failed',
        message: err?.message || 'Unable to load demo data.',
        tone: 'danger',
      });
    }
  };

  const handleResetDemo = async () => {
    if (isMockMode) {
      resetDemoData();
      setResetOpen(false);
      addToast({ title: 'Reset complete', message: 'Demo entries cleared.', tone: 'success' });
      return;
    }

    try {
      await resetDemoMutation.mutateAsync();
      setResetOpen(false);
      addToast({ title: 'Reset complete', message: 'Demo entries cleared.', tone: 'success' });
    } catch (err) {
      setResetOpen(false);
      addToast({
        title: 'Reset failed',
        message: err?.message || 'Unable to reset demo data.',
        tone: 'danger',
      });
    }
  };

  const themeOptions = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
  ];

  const isLoadingPage = !isMockMode && settingsQuery.isLoading;
  const isErrorPage = !isMockMode && settingsQuery.isError;

  return (
    <PageStateFrame
      eyebrow="09 / CLOUD FINANCE"
      title="WORKSPACE SETTINGS"
      subtitle="Manage appearance, workspace details, spike rules, and demo data."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={settingsQuery.error?.message}
      onRetry={() => settingsQuery.refetch()}
    >
      <div className="flex flex-col gap-6">
        <Card title="APPEARANCE" headerVariant="primary">
          <div className="flex flex-col gap-3">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-text">
                WORKSPACE THEME
              </div>
              <p className="font-body text-sm text-text/80 mt-0.5">
                Choose the color mode for your workspace. Saved in localStorage and respects
                reduced-motion settings.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {themeOptions.map((opt) => {
                const active = preference === opt.id;
                return (
                  <Button
                    key={opt.id}
                    variant={active ? 'secondary' : 'ghost'}
                    className={!active ? 'border-[3px] shadow-hard bg-surface' : ''}
                    aria-pressed={active}
                    onClick={() => setTheme(opt.id)}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </div>
          </div>
        </Card>

        <Card title="WORKSPACE PROFILE & SPIKE RULE" headerVariant="accent">
          <form onSubmit={handleSaveWorkspace} noValidate className="flex flex-col gap-4 max-w-2xl">
            <Input
              label="Workspace Name"
              disabled={!isMockMode || !isAdmin}
              value={wsName}
              error={errors.wsName}
              onChange={(e) => {
                setWsName(e.target.value);
                setErrors((prev) => ({ ...prev, wsName: '' }));
              }}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Spike Multiplier (1–20x)"
                type="number"
                step="0.1"
                min="1"
                max="20"
                disabled={!isAdmin}
                value={multiplier}
                error={errors.multiplier}
                onChange={(e) => {
                  setMultiplier(e.target.value);
                  setErrors((prev) => ({ ...prev, multiplier: '' }));
                }}
              />
              <Input
                label="Spike Minimum (INR)"
                type="number"
                step="0.01"
                min="0"
                disabled={!isAdmin}
                value={minAmount}
                error={errors.minAmount}
                onChange={(e) => {
                  setMinAmount(e.target.value);
                  setErrors((prev) => ({ ...prev, minAmount: '' }));
                }}
              />
            </div>
            {isAdmin && (
              <Button
                type="submit"
                variant="ghost"
                loading={updateSettingsMutation.isPending}
                className="self-start border-[3px] shadow-hard bg-surface"
              >
                Save Changes
              </Button>
            )}
          </form>
        </Card>

        {isAdmin && (
          <Card title="DEMO DATA" headerVariant="accent">
            <div className="flex flex-col gap-4">
              <p className="font-body text-base text-text/85">
                Explore the workspace with seeded INR cloud charges, budgets, alerts, and savings
                ideas, or reset only demo-tagged records.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="ghost"
                  loading={seedDemoMutation.isPending}
                  className="border-[3px] shadow-hard bg-surface"
                  onClick={handleLoadDemo}
                >
                  Load Demo
                </Button>
                <Button
                  variant="danger"
                  disabled={seedDemoMutation.isPending}
                  onClick={() => setResetOpen(true)}
                >
                  Reset Demo
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Demo Data"
        message="Remove only demo-seeded cost entries while keeping manually created records?"
        confirmLabel="Reset demo data"
        loading={resetDemoMutation.isPending}
        onConfirm={handleResetDemo}
      />
    </PageStateFrame>
  );
}

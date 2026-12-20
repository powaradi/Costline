import { useEffect, useState } from 'react';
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

  const resolvedWorkspaceName =
    (!isMockMode && typeof user?.workspace === 'object' && user.workspace?.name) || workspace.name;

  const [wsName, setWsName] = useState(resolvedWorkspaceName);
  const [multiplier, setMultiplier] = useState(String(workspace.spikeAlertMultiplier));
  const [minAmount, setMinAmount] = useState(String(workspace.spikeAlertMinimumAmount));
  const [errors, setErrors] = useState({});
  const [resetOpen, setResetOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setWsName(resolvedWorkspaceName);
    setMultiplier(String(workspace.spikeAlertMultiplier));
    setMinAmount(String(workspace.spikeAlertMinimumAmount));
    setErrors({});
  }, [resolvedWorkspaceName, workspace]);

  const handleSaveWorkspace = (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmedName = wsName.trim();
    const parsedMultiplier = Number(multiplier);
    const parsedMin = Number(minAmount);

    if (!trimmedName) {
      nextErrors.wsName = 'Workspace name is required';
    }
    if (!Number.isFinite(parsedMultiplier) || parsedMultiplier < 1 || parsedMultiplier > 20) {
      nextErrors.multiplier = 'Enter a multiplier between 1 and 20';
    }
    if (!Number.isFinite(parsedMin) || parsedMin < 0) {
      nextErrors.minAmount = 'Enter an amount of 0 INR or higher';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      addToast({ title: 'Invalid settings', message: 'Fix highlighted fields.', tone: 'danger' });
      return;
    }

    setErrors({});
    setWorkspace((prev) => ({
      ...prev,
      name: trimmedName,
      spikeAlertMultiplier: parsedMultiplier,
      spikeAlertMinimumAmount: parsedMin,
    }));
    addToast({ title: 'Saved', message: 'Workspace & spike settings updated.', tone: 'success' });
  };

  const themeOptions = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
  ];

  return (
    <PageStateFrame
      eyebrow="09 / CLOUD FINANCE"
      title="WORKSPACE SETTINGS"
      subtitle="Manage appearance, workspace details, spike rules, and demo data."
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
          <form onSubmit={handleSaveWorkspace} className="flex flex-col gap-4 max-w-2xl">
            <Input
              label="Workspace Name"
              disabled={!isAdmin}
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
                  className="border-[3px] shadow-hard bg-surface"
                  onClick={() => {
                    loadDemoData();
                    addToast({
                      title: 'Demo data loaded',
                      message: 'Seeded 3 projects, budgets, alerts, and savings.',
                      tone: 'success',
                    });
                  }}
                >
                  Load Demo
                </Button>
                <Button variant="danger" onClick={() => setResetOpen(true)}>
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
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
          addToast({ title: 'Reset complete', message: 'Demo entries cleared.', tone: 'success' });
        }}
      />
    </PageStateFrame>
  );
}

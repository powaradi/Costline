import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageStateFrame } from '../components/layout/page-state-frame';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Progress,
  Textarea,
  useToast,
} from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

export function ProjectsPage() {
  const { user } = useAuth();
  const { projects, setProjects, budgets, costs } = useMockStore();
  const { addToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const isAdmin = user?.role === 'admin';

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setNameError('');
    setModalOpen(true);
  };

  const openEdit = (proj) => {
    setEditing(proj);
    setName(proj.name);
    setDescription(proj.description || '');
    setNameError('');
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError('Project name is required');
      return;
    }
    if (editing) {
      setProjects((prev) =>
        prev.map((p) => (p.id === editing.id ? { ...p, name: name.trim(), description } : p))
      );
      addToast({ title: 'Updated', message: `Project ${name.trim()} updated.`, tone: 'success' });
    } else {
      setProjects((prev) => [
        ...prev,
        { id: `proj-${Date.now()}`, name: name.trim(), description, monthSpend: 0 },
      ]);
      addToast({ title: 'Created', message: `Project ${name.trim()} created.`, tone: 'success' });
    }
    setModalOpen(false);
  };

  const handleDelete = () => {
    const hasCosts = costs.some((c) => c.projectId === deleteTarget.id);
    if (hasCosts) {
      addToast({
        title: '409 Conflict',
        message: 'Cannot delete a project with existing cost entries.',
        tone: 'danger',
      });
      setDeleteTarget(null);
      return;
    }
    setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    setDeleteTarget(null);
    addToast({ title: 'Deleted', message: 'Project removed.', tone: 'success' });
  };

  const recentActivity = costs.slice(0, 3).map((entry) => ({
    id: entry.id,
    date: entry.date,
    label: `${entry.provider.toUpperCase()} · ${entry.service}`,
    detail: `${entry.projectName} logged ${formatINR(entry.amount)} (${entry.environment}).`,
  }));

  return (
    <PageStateFrame
      eyebrow="03 / CLOUD FINANCE"
      title="PROJECTS"
      subtitle="See what each project costs and who owns its monthly cap."
      isEmpty={projects.length === 0}
      emptyTitle="No projects yet"
      emptyDescription="Create a project before logging cloud expenses."
      emptyActionLabel={isAdmin ? 'New project' : undefined}
      onEmptyAction={isAdmin ? openCreate : undefined}
      action={
        isAdmin && (
          <Button variant="primary" onClick={openCreate}>
            <Plus
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span>New Project</span>
          </Button>
        )
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {projects.map((proj, index) => {
          const budgetRecord = budgets.find(
            (b) => b.projectId === proj.id && b.month === '2026-12'
          );
          const budgetAmt = budgetRecord?.budget ?? 0;
          const burnPercent = budgetAmt > 0 ? (proj.monthSpend / budgetAmt) * 100 : 0;
          const burnStatus =
            budgetAmt <= 0
              ? 'ok'
              : burnPercent >= 100
                ? 'over'
                : burnPercent >= 80
                  ? 'warning'
                  : 'ok';
          const code = `PRJ-${String(index + 1).padStart(3, '0')}`;
          const headerVariant = index % 3 === 2 ? 'primary' : 'accent';

          return (
            <Card key={proj.id} title={proj.name.toUpperCase()} headerVariant={headerVariant}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  {code}
                </span>
                <Badge value="active" label="ACTIVE" />
              </div>

              <div className="mono-num text-3xl font-semibold text-text">
                {formatINR(proj.monthSpend)}
              </div>
              <p className="font-body italic text-sm text-text/80 pb-3 border-b-[2px] border-border">
                December spend
              </p>

              <div className="mt-3 flex flex-col gap-2 font-mono text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text/70 uppercase">SCOPE /</span>
                  <span className="truncate text-right text-text">
                    {proj.description || 'Core cloud workload'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text/70 uppercase">BUDGET /</span>
                  <span className="mono-num font-semibold text-text">
                    {budgetAmt > 0 ? formatINR(budgetAmt) : 'Not set'}
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <Progress
                  value={burnPercent}
                  status={burnStatus}
                  segments={10}
                  label={`${proj.name} budget burn`}
                />
              </div>

              <div className="mt-4 pt-3 flex items-center justify-between gap-2">
                <Link
                  to={`/app/costs?project=${proj.id}`}
                  className="inline-flex items-center justify-center min-h-[40px] px-4 font-display text-xs uppercase tracking-wide bg-surface text-text border-[3px] border-border shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 transition-transform duration-150"
                >
                  VIEW COSTS
                </Link>
                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${proj.name}`}
                      onClick={() => openEdit(proj)}
                    >
                      <Pencil
                        className="h-4 w-4"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${proj.name}`}
                      onClick={() => setDeleteTarget(proj)}
                    >
                      <Trash2
                        className="h-4 w-4 text-danger"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card title="PROJECT ACTIVITY" headerVariant="primary" noPadding className="mt-6">
        <div className="divide-y divide-border/25">
          {recentActivity.length === 0 ? (
            <p className="p-4 font-body italic text-sm text-text/80">
              No recent project cost activity recorded.
            </p>
          ) : (
            recentActivity.map((item, idx) => (
              <div
                key={item.id}
                className={`px-4 py-3 ${idx % 2 === 1 ? 'bg-surface-2' : 'bg-surface'}`}
              >
                <div className="font-mono text-[11px] uppercase tracking-wider text-primary">
                  {item.date} · {item.label}
                </div>
                <p className="font-body text-sm text-text mt-0.5">{item.detail}</p>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Project' : 'New Project'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="project-form">
              {editing ? 'Save' : 'Create'}
            </Button>
          </>
        }
      >
        <form id="project-form" onSubmit={handleSave} className="flex flex-col gap-4">
          <Input
            label="Project Name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameError('');
            }}
            error={nameError}
            placeholder="web-app"
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary of services in this project"
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Project"
        message={`Delete project "${deleteTarget?.name}"? Projects with existing cost entries cannot be removed.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </PageStateFrame>
  );
}

import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, Input, Modal, Select, Textarea, useToast } from '../components/ui';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

const COLUMNS = [
  { id: 'open', label: 'OPEN', headerVariant: 'accent' },
  { id: 'in_progress', label: 'IN PROGRESS', headerVariant: 'primary' },
  { id: 'done', label: 'DONE', headerVariant: 'accent' },
];

export function SavingsPage() {
  const { savings, setSavings, projects } = useMockStore();
  const { addToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id || '');

  const totals = useMemo(() => {
    const sum = (status) =>
      savings
        .filter((s) => s.status === status)
        .reduce((acc, s) => acc + s.estimatedMonthlySaving, 0);
    const open = sum('open');
    const inProgress = sum('in_progress');
    const done = sum('done');
    return {
      open,
      inProgress,
      done,
      all: open + inProgress + done,
    };
  }, [savings]);

  const moveStatus = (id, nextStatus) => {
    setSavings((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    addToast({ title: 'Updated', message: 'Savings item status updated.', tone: 'success' });
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!title.trim() || Number(amount) < 0 || !amount) return;
    const proj = projects.find((p) => p.id === projectId);
    setSavings((prev) => [
      {
        id: `sav-${Date.now()}`,
        projectId: projectId || null,
        projectName: proj?.name || null,
        title: title.trim(),
        description,
        estimatedMonthlySaving: Number(amount),
        status: 'open',
      },
      ...prev,
    ]);
    setTitle('');
    setDescription('');
    setAmount('');
    setModalOpen(false);
    addToast({ title: 'Added', message: 'Savings idea created.', tone: 'success' });
  };

  return (
    <PageStateFrame
      eyebrow="06 / CLOUD FINANCE"
      title="SAVINGS BOARD"
      subtitle="Find, track, and close opportunities to reduce monthly spend."
      isEmpty={savings.length === 0}
      action={
        <Button
          variant="ghost"
          className="border-[3px] shadow-hard bg-surface"
          onClick={() => setModalOpen(true)}
        >
          <Plus
            className="h-4 w-4"
            strokeWidth={2}
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          />
          <span>Add Idea</span>
        </Button>
      }
    >
      <Card title="ESTIMATED MONTHLY SAVINGS" headerVariant="accent">
        <div className="mono-num text-3xl sm:text-4xl font-semibold text-primary">
          {formatINR(totals.all)}
        </div>
        <p className="font-body text-sm text-text/85 mt-1">
          Across {savings.length} ideas · {formatINR(totals.done)} already realized.
        </p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {COLUMNS.map((col) => {
          const items = savings.filter((s) => s.status === col.id);
          return (
            <Card
              key={col.id}
              title={col.label}
              headerVariant={col.headerVariant}
              headerMeta={String(items.length).padStart(2, '0')}
              className="bg-surface-2"
            >
              <div className="flex flex-col gap-3">
                {items.length === 0 ? (
                  <p className="font-body italic text-sm text-text/70">No items in this column.</p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-surface border-[2px] border-border p-4 flex flex-col gap-2"
                    >
                      <span className="font-mono text-xs text-primary">
                        {item.projectName || 'workspace-wide'}
                      </span>
                      <h3 className="font-display font-black text-base uppercase text-text">
                        {item.title}
                      </h3>
                      <div className="mono-num text-lg font-semibold text-text">
                        {formatINR(item.estimatedMonthlySaving)} / MO
                      </div>
                      <p className="font-body text-sm text-text/80">{item.description}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {item.status === 'open' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="border-[3px] shadow-hard bg-surface"
                            onClick={() => moveStatus(item.id, 'in_progress')}
                          >
                            Start Work
                          </Button>
                        )}
                        {item.status === 'in_progress' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="border-[3px] shadow-hard bg-surface"
                            onClick={() => moveStatus(item.id, 'done')}
                          >
                            Mark Done
                          </Button>
                        )}
                        {item.status === 'done' && (
                          <Badge value="active" label="VERIFIED" />
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Savings Idea"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="saving-form">
              Save idea
            </Button>
          </>
        }
      >
        <form id="saving-form" onSubmit={handleCreate} className="flex flex-col gap-4">
          <Input
            label="Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Rightsize idle NAT gateways"
          />
          <Select
            label="Project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder="Workspace-wide"
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Input
            label="Estimated Monthly Saving (INR)"
            type="number"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="15000"
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </form>
      </Modal>
    </PageStateFrame>
  );
}

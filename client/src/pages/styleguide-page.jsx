import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CommandPalette,
  ConfirmDialog,
  DateRange,
  Drawer,
  EmptyState,
  Input,
  Modal,
  PageSkeleton,
  Progress,
  Select,
  StatCard,
  Table,
  Tabs,
  Textarea,
  useToast,
} from '../components/ui';
import { useTheme } from '../hooks/use-theme';

const TOKEN_SWATCHES = [
  { name: 'bg', css: 'bg-bg text-text' },
  { name: 'surface', css: 'bg-surface text-text' },
  { name: 'surface-2', css: 'bg-surface-2 text-text' },
  { name: 'primary', css: 'bg-primary text-on-primary' },
  { name: 'accent', css: 'bg-accent text-on-accent' },
  { name: 'success', css: 'bg-success text-on-primary' },
  { name: 'danger', css: 'bg-danger text-on-primary' },
  { name: 'border / text', css: 'bg-border text-surface' },
];

export function StyleguidePage() {
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const [tab, setTab] = useState('one');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <div className="min-h-screen bg-bg text-text p-6 md:p-10">
      <div className="max-w-6xl mx-auto flex flex-col gap-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-[3px] border-border pb-4">
          <div>
            <span className="font-mono text-xs uppercase bg-accent text-on-accent px-2 py-0.5 border border-border">
              DEV ONLY · LEDGER-POSTER SYSTEM
            </span>
            <h1 className="page-title mt-2">COSTLINE STYLEGUIDE</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={toggleTheme}>
              {theme === 'dark' ? (
                <Sun
                  className="h-4 w-4"
                  strokeWidth={2}
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  aria-hidden="true"
                />
              ) : (
                <Moon
                  className="h-4 w-4"
                  strokeWidth={2}
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  aria-hidden="true"
                />
              )}
              <span>Theme: {theme}</span>
            </Button>
            <Link to="/app/overview">
              <Button variant="primary">Open App</Button>
            </Link>
          </div>
        </header>

        {/* Tokens */}
        <Card title="Color & Shadow Tokens">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {TOKEN_SWATCHES.map((sw) => (
              <div
                key={sw.name}
                className={`border-[2px] border-border shadow-hard p-4 font-mono text-xs font-semibold uppercase ${sw.css}`}
              >
                {sw.name}
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-6">
            <div className="bg-surface border-[2px] border-border shadow-hard px-4 py-3 font-mono text-xs">
              shadow-hard (4px 4px 0)
            </div>
            <div className="bg-surface border-[3px] border-border shadow-hard-lg px-4 py-3 font-mono text-xs">
              shadow-hard-lg (6px 6px 0)
            </div>
          </div>
        </Card>

        {/* Typography */}
        <Card title="Typography Scale">
          <div className="flex flex-col gap-3">
            <p className="page-title">PAGE TITLE — INTER 900</p>
            <p className="section-title">SECTION TITLE — 1.5REM INTER 900</p>
            <p className="font-body text-base">
              Body text uses Lora (16px minimum).{' '}
              <span className="italic">Supporting captions use Lora italic.</span>
            </p>
            <p className="mono-num text-base">
              IBM Plex Mono Tabular: ₹11,53,106.72 · 2026-12-19 · proj-web-app
            </p>
          </div>
        </Card>

        {/* Buttons */}
        <Card title="Buttons (All Variants & States)">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
            <Button variant="primary" loading>
              Loading
            </Button>
          </div>
        </Card>

        {/* Form Controls */}
        <Card title="Inputs, Select, Textarea, DateRange">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Default Input" placeholder="EC2 compute" />
            <Input
              label="Error Input"
              defaultValue="bad"
              error="Amount must have at most 2 decimal places"
            />
            <Input label="Disabled Input" defaultValue="Read only" disabled />
            <Select
              label="Provider Select"
              options={[
                { value: 'AWS', label: 'AWS' },
                { value: 'GCP', label: 'GCP' },
              ]}
            />
            <DateRange label="Date Range" from="2026-12-01" to="2026-12-19" />
            <Textarea label="Notes" placeholder="Optional details..." />
          </div>
        </Card>

        {/* Badges, Progress, Tabs, StatCards */}
        <Card title="Badges, Progress & Tabs">
          <div className="flex flex-wrap gap-2 mb-6">
            <Badge value="AWS" />
            <Badge value="GCP" />
            <Badge value="Azure" />
            <Badge value="Other" />
            <Badge value="prod" />
            <Badge value="staging" />
            <Badge value="dev" />
            <Badge value="warning" />
            <Badge value="critical" />
            <Badge value="ok" />
            <Badge value="over" />
            <Badge value="open" />
            <Badge value="in_progress" />
            <Badge value="done" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Progress value={55} status="ok" label="OK progress" />
            <Progress value={85} status="warning" label="Warning progress" />
            <Progress value={100} status="over" label="Over progress" />
          </div>
          <Tabs
            activeTab={tab}
            onChange={setTab}
            tabs={[
              { id: 'one', label: 'Open', count: 3 },
              { id: 'two', label: 'Acknowledged', count: 1 },
            ]}
          />
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <StatCard
            label="Month-to-date"
            value="₹11,53,106.72"
            changePercent={14.2}
            caption="StatCard with change badge"
            tone="primary"
          />
          <StatCard
            label="Budget Burn"
            value="112.0%"
            changePercent={-4.5}
            caption="Danger tone StatCard"
            tone="danger"
          />
        </div>

        {/* Table, Skeleton, EmptyState */}
        <Table
          caption="Sample ledger table"
          sortKey="amount"
          sortDir="desc"
          onSort={() => {}}
          columns={[
            { key: 'date', label: 'Date', sortable: true },
            { key: 'project', label: 'Project' },
            { key: 'amount', label: 'Amount', align: 'right', sortable: true },
          ]}
          data={[
            { id: '1', date: '2026-12-19', project: 'data-pipeline', amount: '₹1,45,200.50' },
            { id: '2', date: '2026-12-18', project: 'web-app', amount: '₹98,450.22' },
          ]}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <EmptyState
            title="No entries found"
            description="Adjust filters or import a cloud billing CSV."
            actionLabel="Import CSV"
            onAction={() => {}}
          />
          <Card title="Overlay & Toast Triggers">
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" onClick={() => setModalOpen(true)}>
                Open Modal
              </Button>
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                Open Confirm
              </Button>
              <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
                Open Drawer
              </Button>
              <Button variant="ghost" onClick={() => setPaletteOpen(true)}>
                Command Palette
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  addToast({ title: 'Saved', message: 'Toast auto-dismisses in 4s.', tone: 'success' })
                }
              >
                Trigger Toast
              </Button>
            </div>
          </Card>
        </div>

        <Card title="Skeleton State">
          <PageSkeleton rows={2} />
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Modal Preview">
        <p className="font-body">Native top-layer dialog with 3px border and hard shadow.</p>
      </Modal>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
        title="Delete Item"
        message="Confirm dialogs focus Cancel by default."
      />
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Drawer Preview">
        <p className="font-body">480px slide-in drawer.</p>
      </Drawer>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={[
          { id: '1', label: 'Overview', group: 'Page', onSelect: () => {} },
          { id: '2', label: 'Toggle Theme', group: 'Theme', onSelect: toggleTheme },
        ]}
      />
    </div>
  );
}

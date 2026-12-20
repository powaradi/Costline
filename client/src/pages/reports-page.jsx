import { Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Button, Card, Select, Table, useToast } from '../components/ui';
import { getProjectSpendForMonth, useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

export function ReportsPage() {
  const { workspace, costs, projects, budgets } = useMockStore();
  const { addToast } = useToast();
  const [month, setMonth] = useState('2026-12');

  const entries = costs.filter((c) => c.date.startsWith(month));
  const totalSpend = projects.reduce((sum, p) => sum + getProjectSpendForMonth(p, month), 0);

  const projectSummaryRows = projects.map((proj) => {
    const budgetAmt =
      budgets.find((b) => b.projectId === proj.id && b.month === month)?.budget ?? 0;
    const spent = getProjectSpendForMonth(proj, month);
    const pct = budgetAmt > 0 ? Math.round((spent / budgetAmt) * 100) : 0;
    return {
      id: proj.id,
      name: proj.name,
      spent,
      budget: budgetAmt,
      pct,
    };
  });

  const handleDownloadCsv = () => {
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
  };

  const monthTitle = month === '2026-12' ? 'DECEMBER 2026' : 'NOVEMBER 2026';
  const monthMeta = month === '2026-12' ? 'DEC 2026 · INR' : 'NOV 2026 · INR';

  return (
    <PageStateFrame
      eyebrow="07 / CLOUD FINANCE"
      title="MONTHLY REPORTS"
      subtitle="Review a month-end snapshot and share it with your team."
      action={
        <Select
          aria-label="Report month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          options={[
            { value: '2026-12', label: 'DEC 2026' },
            { value: '2026-11', label: 'NOV 2026' },
          ]}
          className="w-36"
        />
      }
    >
      <Card title="REPORT PREVIEW" headerVariant="primary" headerMeta={monthMeta}>
        <div className="flex flex-col gap-3">
          <div className="font-mono text-xs uppercase tracking-wider text-primary">
            {workspace.name.toUpperCase()} / {monthTitle}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight">
            CLOUD SPEND SUMMARY
          </h2>
          <div className="mono-num text-3xl sm:text-4xl font-semibold text-primary">
            {formatINR(totalSpend)}
          </div>
          <p className="font-body text-sm text-text/85 pb-3 border-b-[2px] border-border">
            Total posted spend across {projects.length} active projects · {entries.length} ledger
            items.
          </p>

          <div className="divide-y divide-border/25 border-b-[2px] border-border">
            {projectSummaryRows.map((row, idx) => (
              <div
                key={row.id}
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
        <Button variant="primary" onClick={handleDownloadCsv}>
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
    </PageStateFrame>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { PageStateFrame } from '../components/layout/page-state-frame';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DateRange,
  Drawer,
  Input,
  Modal,
  Select,
  Table,
  Textarea,
  useToast,
} from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';
import { formatINR } from '../utils/format';

const costFormSchema = z.object({
  projectId: z.string().min(1, 'Project is required'),
  provider: z.enum(['AWS', 'GCP', 'Azure', 'Other']),
  service: z.string().trim().min(1, 'Service is required'),
  environment: z.enum(['prod', 'staging', 'dev']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  notes: z.string().max(500).optional().default(''),
});

const PAGE_SIZE = 6;

export function CostsPage() {
  const { user } = useAuth();
  const { costs, setCosts, projects } = useMockStore();
  const { inspector, setInspector } = useOutletContext() || {};
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [projectFilter, setProjectFilter] = useState(searchParams.get('project') || '');
  const [providerFilter, setProviderFilter] = useState('');
  const [envFilter, setEnvFilter] = useState('');
  const [queryFilter, setQueryFilter] = useState('');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importStep, setImportStep] = useState(1);
  const [importFile, setImportFile] = useState(null);
  const [importError, setImportError] = useState('');
  const [createMissingProjects, setCreateMissingProjects] = useState(false);
  const [dryRunResult, setDryRunResult] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(costFormSchema),
    defaultValues: {
      projectId: projects[0]?.id || '',
      provider: 'AWS',
      service: '',
      environment: 'prod',
      date: '2026-12-19',
      amount: '',
      notes: '',
    },
  });

  useEffect(() => {
    setProjectFilter(searchParams.get('project') || '');
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'add') {
      setEditingEntry(null);
      reset({
        projectId: projects[0]?.id || '',
        provider: 'AWS',
        service: '',
        environment: 'prod',
        date: '2026-12-19',
        amount: '',
        notes: '',
      });
      setDrawerOpen(true);
    } else if (action === 'import') {
      setImportStep(1);
      setImportFile(null);
      setImportError('');
      setDryRunResult(null);
      setImportOpen(true);
    }
  }, [searchParams, projects, reset]);

  const filtered = useMemo(() => {
    return costs
      .filter((c) => {
        if (fromDate && c.date < fromDate) return false;
        if (toDate && c.date > toDate) return false;
        if (projectFilter && c.projectId !== projectFilter) return false;
        if (providerFilter && c.provider !== providerFilter) return false;
        if (envFilter && c.environment !== envFilter) return false;
        if (
          queryFilter &&
          !`${c.service} ${c.notes}`.toLowerCase().includes(queryFilter.toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = sortKey === 'amount' ? a.amount - b.amount : a.date.localeCompare(b.date);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    costs,
    fromDate,
    toDate,
    projectFilter,
    providerFilter,
    envFilter,
    queryFilter,
    sortKey,
    sortDir,
  ]);

  const totalAmount = useMemo(
    () => filtered.reduce((sum, item) => sum + item.amount, 0),
    [filtered]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const startIndex = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, filtered.length);

  const openAddDrawer = () => {
    setEditingEntry(null);
    reset({
      projectId: projects[0]?.id || '',
      provider: 'AWS',
      service: '',
      environment: 'prod',
      date: '2026-12-19',
      amount: '',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (entry) => {
    setEditingEntry(entry);
    reset({
      projectId: entry.projectId,
      provider: entry.provider,
      service: entry.service,
      environment: entry.environment,
      date: entry.date,
      amount: entry.amount,
      notes: entry.notes || '',
    });
    setDrawerOpen(true);
  };

  const closeActionParam = () => {
    if (searchParams.get('action')) {
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  };

  const onSaveCost = (values) => {
    const proj = projects.find((p) => p.id === values.projectId);
    if (editingEntry) {
      const updated = {
        ...editingEntry,
        ...values,
        projectName: proj?.name || editingEntry.projectName,
      };
      setCosts((prev) => prev.map((c) => (c.id === editingEntry.id ? updated : c)));
      if (inspector?.entryId === editingEntry.id) {
        openInspector(updated);
      }
      addToast({ title: 'Updated', message: `${values.service} entry saved.`, tone: 'success' });
    } else {
      setCosts((prev) => [
        {
          id: `cost-${Date.now()}`,
          ...values,
          projectName: proj?.name || 'Project',
          source: 'manual',
        },
        ...prev,
      ]);
      addToast({ title: 'Added', message: `${values.service} cost recorded.`, tone: 'success' });
    }
    setDrawerOpen(false);
    closeActionParam();
  };

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const openInspector = (row) => {
    setInspector?.({
      entryId: row.id,
      title: 'Cost Details',
      content: (
        <div className="flex flex-col gap-3">
          <p className="font-mono text-xs uppercase text-primary">{row.id.toUpperCase()}</p>
          <p className="mono-num text-3xl font-medium text-primary">{formatINR(row.amount)}</p>
          <p className="font-body text-sm text-text/90">
            {row.service} · {row.notes || 'Cloud service usage'}
          </p>

          <div className="flex flex-col gap-2 pt-1">
            {[
              { label: 'DATE', val: row.date },
              { label: 'PROJECT', val: row.projectName },
              { label: 'PROVIDER', val: row.provider },
              { label: 'ENVIRONMENT', val: row.environment.toUpperCase() },
              { label: 'SOURCE', val: `${row.source.toUpperCase()} entry` },
            ].map((field) => (
              <div key={field.label} className="bg-surface-2 px-3 py-2">
                <p className="font-mono text-[0.65rem] font-semibold uppercase text-text/75">
                  {field.label}
                </p>
                <p className="font-mono text-xs font-medium text-text mt-0.5">{field.val}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <Button
              variant="ghost"
              className="border-[3px] shadow-hard w-full"
              onClick={() => openEditDrawer(row)}
            >
              Edit cost
            </Button>
            <Button variant="danger" className="w-full" onClick={() => setDeleteTarget(row)}>
              Delete cost
            </Button>
          </div>
        </div>
      ),
    });
  };

  const handleFilePick = (file) => {
    setImportError('');
    setDryRunResult(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setImportFile(null);
      setImportError('Only .csv files are accepted.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImportFile(null);
      setImportError('File exceeds the 2 MB maximum limit.');
      return;
    }
    setImportFile(file);
  };

  const runMockDryRun = () => {
    setDryRunResult({
      totalRows: 5,
      valid: 3,
      invalid: 2,
      errors: [
        { row: 3, field: 'amount', message: 'Amount must have at most 2 decimal places' },
        { row: 5, field: 'project', message: 'Project "unknown-app" does not exist in workspace' },
      ],
    });
    setImportStep(2);
  };

  const confirmMockImport = () => {
    setCosts((prev) => [
      {
        id: `cost-csv-${Date.now()}`,
        date: '2026-12-19',
        projectId: projects[0]?.id || 'proj-web',
        projectName: projects[0]?.name || 'web-app',
        provider: 'AWS',
        service: 'CloudFront',
        environment: 'prod',
        amount: 6420.5,
        notes: `Imported from ${importFile?.name || 'costs.csv'}`,
        source: 'csv',
      },
      ...prev,
    ]);
    setImportOpen(false);
    setImportStep(1);
    setImportFile(null);
    closeActionParam();
    addToast({
      title: 'CSV Imported',
      message: `${dryRunResult?.valid || 3} valid entries added to ledger.`,
      tone: 'success',
    });
  };

  const columns = [
    {
      key: 'date',
      label: 'Date',
      sortable: true,
      render: (row) => <span className="mono-num text-xs">{row.date}</span>,
    },
    {
      key: 'provider',
      label: 'Provider',
      render: (row) => <Badge value={row.provider} />,
    },
    {
      key: 'service',
      label: 'Service',
      render: (row) => <span className="font-display font-black text-sm">{row.service}</span>,
    },
    {
      key: 'projectName',
      label: 'Project',
      render: (row) => <span className="font-mono text-xs">{row.projectName}</span>,
    },
    {
      key: 'environment',
      label: 'Environment',
      render: (row) => <Badge value={row.environment} />,
    },
    {
      key: 'amount',
      label: 'Amount (INR)',
      align: 'right',
      sortable: true,
      render: (row) => formatINR(row.amount),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => openEditDrawer(row)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Delete ${row.service}`}
            onClick={() => setDeleteTarget(row)}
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
      ),
    },
  ];

  return (
    <PageStateFrame
      eyebrow="02 / CLOUD FINANCE"
      title="COST LEDGER"
      subtitle="Review, filter, and record every cloud charge."
      isEmpty={costs.length === 0}
      emptyTitle="No cost entries recorded"
      emptyDescription="Add a manual expense or import a cloud billing CSV."
      emptyActionLabel="Add cost"
      onEmptyAction={openAddDrawer}
      action={
        <>
          <Button
            variant="ghost"
            className="border-[3px] shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-hard-lg"
            onClick={() => {
              setImportStep(1);
              setImportFile(null);
              setImportError('');
              setDryRunResult(null);
              setImportOpen(true);
            }}
          >
            <Upload
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span>Import CSV</span>
          </Button>
          <Button variant="primary" onClick={openAddDrawer}>
            <Plus
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span>Add cost</span>
          </Button>
        </>
      }
    >
      {/* Marigold-headed Filter Bar Card */}
      <Card title="Filter Costs" headerVariant="accent" headerMeta="DEC 2026">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
          <div className="xl:col-span-2">
            <DateRange
              label="Date Range"
              from={fromDate}
              to={toDate}
              onFromChange={setFromDate}
              onToChange={setToDate}
            />
          </div>
          <Select
            label="Project"
            value={projectFilter}
            onChange={(e) => {
              const nextVal = e.target.value;
              setProjectFilter(nextVal);
              setPage(1);
              const nextParams = new URLSearchParams(searchParams);
              if (nextVal) {
                nextParams.set('project', nextVal);
              } else {
                nextParams.delete('project');
              }
              setSearchParams(nextParams, { replace: true });
            }}
            placeholder="Project"
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Select
            label="Provider"
            value={providerFilter}
            onChange={(e) => {
              setProviderFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Provider"
            options={['AWS', 'GCP', 'Azure', 'Other'].map((p) => ({ value: p, label: p }))}
          />
          <Select
            label="Environment"
            value={envFilter}
            onChange={(e) => {
              setEnvFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Environment"
            options={['prod', 'staging', 'dev'].map((env) => ({ value: env, label: env }))}
          />
          <Input
            label="Search"
            placeholder="Search costs"
            value={queryFilter}
            onChange={(e) => {
              setQueryFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      {/* Cobalt-headed Cost Entries Table Card */}
      <Card
        title="Cost Entries"
        headerVariant="primary"
        headerMeta={`${String(startIndex).padStart(2, '0')}–${String(endIndex).padStart(2, '0')} / ${String(filtered.length).padStart(2, '0')} ENTRIES`}
        noPadding
      >
        <Table
          caption="Cloud cost entries"
          columns={columns}
          data={pageItems}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onRowClick={openInspector}
          className="border-0 shadow-none"
          footer={
            <tr>
              <td colSpan={5} className="px-3 py-3 uppercase">
                TOTAL · INR
              </td>
              <td className="px-3 py-3 text-right mono-num text-base text-primary">
                {formatINR(totalAmount)}
              </td>
              <td />
            </tr>
          }
        />
      </Card>

      {/* Ledger Pagination */}
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono text-xs uppercase text-text/80">
          SHOWING {String(startIndex).padStart(2, '0')}–{String(endIndex).padStart(2, '0')} OF{' '}
          {String(filtered.length).padStart(2, '0')}
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            className="border-[2px] shadow-hard-sm min-w-[40px]"
            disabled={safePage <= 1}
            aria-label="Previous page"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ‹
          </Button>
          <span className="font-mono text-xs font-semibold px-2">
            {safePage} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="border-[2px] shadow-hard-sm min-w-[40px]"
            disabled={safePage >= totalPages}
            aria-label="Next page"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            ›
          </Button>
        </div>
      </div>

      {/* Add / Edit Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          closeActionParam();
        }}
        eyebrow="COST LEDGER / ENTRY"
        title={editingEntry ? 'Edit Cost' : 'Add Cost'}
        footer={
          <>
            <Button
              variant="ghost"
              className="border-[3px] shadow-hard"
              onClick={() => {
                setDrawerOpen(false);
                closeActionParam();
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="cost-drawer-form">
              {editingEntry ? 'Save changes' : 'Save cost'}
            </Button>
          </>
        }
      >
        <p className="font-body text-sm text-text/85 mb-4">
          Record a charge in your workspace ledger.
        </p>
        <form
          id="cost-drawer-form"
          onSubmit={handleSubmit(onSaveCost)}
          className="flex flex-col gap-4"
        >
          <Select
            label="Project"
            required
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
            error={errors.projectId?.message}
            {...register('projectId')}
          />
          <Select
            label="Provider"
            required
            options={['AWS', 'GCP', 'Azure', 'Other'].map((v) => ({ value: v, label: v }))}
            error={errors.provider?.message}
            {...register('provider')}
          />
          <Input
            label="Service"
            required
            placeholder="e.g. EC2, BigQuery"
            error={errors.service?.message}
            {...register('service')}
          />
          <Select
            label="Environment"
            required
            options={['prod', 'staging', 'dev'].map((v) => ({ value: v, label: v }))}
            error={errors.environment?.message}
            {...register('environment')}
          />
          <Input
            label="Amount (INR)"
            type="number"
            step="0.01"
            required
            placeholder="1847.85"
            error={errors.amount?.message}
            {...register('amount')}
          />
          <Input
            label="Date"
            type="date"
            required
            error={errors.date?.message}
            {...register('date')}
          />
          <Textarea
            label="Notes"
            placeholder="Storage request charges"
            error={errors.notes?.message}
            {...register('notes')}
          />
        </form>
      </Drawer>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Cost Entry"
        message={`Delete ${deleteTarget?.service} (${formatINR(deleteTarget?.amount)}) from ${deleteTarget?.date}?`}
        confirmLabel="Delete entry"
        onConfirm={() => {
          setCosts((prev) => prev.filter((c) => c.id !== deleteTarget.id));
          setDeleteTarget(null);
          setInspector?.(null);
          addToast({ title: 'Deleted', message: 'Cost entry removed.', tone: 'success' });
        }}
      />

      {/* 3-Step CSV Import Wizard */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          closeActionParam();
        }}
        title={`Import Costs — Step ${importStep} of 3`}
        size="lg"
        footer={
          importStep === 1 ? (
            <>
              <Button variant="ghost" onClick={() => setImportOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" disabled={!importFile} onClick={runMockDryRun}>
                Run Dry Check
              </Button>
            </>
          ) : importStep === 2 ? (
            <>
              <Button variant="ghost" onClick={() => setImportStep(1)}>
                Back
              </Button>
              <Button variant="primary" onClick={() => setImportStep(3)}>
                Continue
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setImportStep(2)}>
                Back
              </Button>
              <Button
                variant="primary"
                disabled={!dryRunResult || dryRunResult.valid === 0}
                onClick={confirmMockImport}
              >
                Import {dryRunResult?.valid || 0} Valid Rows
              </Button>
            </>
          )
        }
      >
        {/* 3 Step Bars matching Figma Import Wizard */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { num: 1, label: '01 UPLOAD' },
            { num: 2, label: '02 DRY RUN' },
            { num: 3, label: '03 CONFIRM' },
          ].map((st) => (
            <div
              key={st.num}
              className={`px-3 py-2 border-[2px] border-border font-mono text-xs font-semibold uppercase ${
                importStep === st.num ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text'
              }`}
            >
              {st.label}
            </div>
          ))}
        </div>

        {importStep === 1 && (
          <div className="border-[2px] border-border bg-surface">
            <div className="bg-primary text-on-primary px-4 py-2.5 flex items-center justify-between border-b-[2px] border-border">
              <span className="font-display font-black uppercase text-sm">UPLOAD CSV</span>
              <span className="font-mono text-xs">STEP 1 / 3</span>
            </div>
            <div className="p-4 flex flex-col gap-4">
              <label className="border-[3px] border-dashed border-border bg-surface-2 p-8 flex flex-col items-center justify-center gap-2 text-center cursor-pointer hover:bg-surface">
                <Upload
                  className="h-8 w-8 text-primary"
                  strokeWidth={2}
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  aria-hidden="true"
                />
                <span className="font-display font-black uppercase text-base">
                  {importFile ? importFile.name : 'DROP YOUR CSV HERE'}
                </span>
                <span className="font-mono text-xs text-text/75">
                  Max 2 MB · 5000 rows · UTF-8
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => {
                    handleFilePick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-sm text-text/85">
                  Use the template to match fields for date, provider, service, project,
                  environment, and amount.
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="border-[2px] shadow-hard-sm"
                  onClick={() =>
                    addToast({
                      title: 'Template',
                      message: 'Downloaded costline-import-template.csv',
                      tone: 'primary',
                    })
                  }
                >
                  <Download
                    className="h-4 w-4"
                    strokeWidth={2}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                    aria-hidden="true"
                  />
                  <span>Download Template</span>
                </Button>
              </div>

              {importError && (
                <p role="alert" className="font-mono text-xs text-danger">
                  {importError}
                </p>
              )}

              {user?.role === 'admin' && (
                <label className="inline-flex items-center gap-2 font-mono text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createMissingProjects}
                    onChange={(e) => setCreateMissingProjects(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Create missing projects automatically (Admin only)</span>
                </label>
              )}
            </div>
          </div>
        )}

        {importStep === 2 && dryRunResult && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="border-[2px] border-border bg-surface-2 p-3">
                <p className="font-mono text-xs uppercase">Total Rows</p>
                <p className="mono-num text-2xl font-semibold">{dryRunResult.totalRows}</p>
              </div>
              <div className="border-[2px] border-border bg-success text-on-primary p-3">
                <p className="font-mono text-xs uppercase">Valid</p>
                <p className="mono-num text-2xl font-semibold">{dryRunResult.valid}</p>
              </div>
              <div className="border-[2px] border-border bg-danger text-on-primary p-3">
                <p className="font-mono text-xs uppercase">Invalid</p>
                <p className="mono-num text-2xl font-semibold">{dryRunResult.invalid}</p>
              </div>
            </div>
            <Table
              caption="CSV dry-run row errors"
              rowKey={(r) => `${r.row}-${r.field}`}
              columns={[
                { key: 'row', label: 'Row' },
                { key: 'field', label: 'Field' },
                { key: 'message', label: 'Message' },
              ]}
              data={dryRunResult.errors}
            />
          </div>
        )}

        {importStep === 3 && dryRunResult && (
          <div className="bg-surface-2 border-[2px] border-border p-4 flex flex-col gap-2">
            <p className="font-display font-black uppercase text-base">Ready to commit</p>
            <p className="font-body text-base">
              {dryRunResult.valid} valid rows from <strong>{importFile?.name}</strong> will be
              inserted. {dryRunResult.invalid} invalid rows will be skipped.
            </p>
          </div>
        )}
      </Modal>
    </PageStateFrame>
  );
}

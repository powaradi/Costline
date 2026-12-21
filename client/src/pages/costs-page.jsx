import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Download, Plus, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { applyServerErrors } from '../api/client';
import {
  createCost,
  deleteCost,
  downloadImportTemplate,
  fetchCosts,
  importCosts,
  updateCost,
} from '../api/costs';
import { fetchProjects } from '../api/projects';
import { PageStateFrame } from '../components/layout/page-state-frame';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DateRange,
  Drawer,
  EmptyState,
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

function getTodayUtcIso() {
  return new Date().toISOString().slice(0, 10);
}

function getTomorrowUtcIso() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
    .toISOString()
    .slice(0, 10);
}

const costFormSchema = z.object({
  project: z.string().min(1, 'Project is required'),
  provider: z.enum(['AWS', 'GCP', 'Azure', 'Other']),
  service: z.string().trim().min(1, 'Service is required').max(100, 'Service max 100 chars'),
  environment: z.enum(['prod', 'staging', 'dev']),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
    }, 'Enter a valid calendar date')
    .refine((val) => val <= getTomorrowUtcIso(), 'Date cannot be later than tomorrow'),
  amount: z
    .union([z.string(), z.number()])
    .transform((val) => (typeof val === 'string' ? val.trim() : String(val)))
    .refine((val) => val.length > 0, 'Amount is required')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val), 'Enter a valid non-negative amount (max 2 decimals)')
    .transform((val) => Number(val)),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional().default(''),
});

const PAGE_SIZE = 6;
const VALID_SORTS = new Set(['date', '-date', 'amount', '-amount']);
const COST_FIELDS = ['project', 'provider', 'service', 'environment', 'date', 'amount', 'notes'];

function normalizeCostRow(entry) {
  const projectObj =
    entry?.project && typeof entry.project === 'object' ? entry.project : null;
  const projectId = projectObj?.id || entry?.projectId || (typeof entry?.project === 'string' ? entry.project : '');
  const projectName = projectObj?.name || entry?.projectName || 'Unknown';
  return {
    ...entry,
    projectId,
    projectName,
  };
}

export function CostsPage() {
  const { user, isMockMode } = useAuth();
  const { costs: mockCosts, setCosts: setMockCosts, projects: mockProjects } = useMockStore();
  const { inspector, setInspector } = useOutletContext() || {};
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const fromDate = searchParams.get('from') || '';
  const toDate = searchParams.get('to') || '';
  const projectFilter = searchParams.get('project') || '';
  const providerFilter = searchParams.get('provider') || '';
  const envFilter = searchParams.get('environment') || '';
  const queryFilter = searchParams.get('q') || '';
  const rawSort = searchParams.get('sort') || '-date';
  const sort = VALID_SORTS.has(rawSort) ? rawSort : '-date';
  const sortKey = sort.startsWith('-') ? sort.slice(1) : sort;
  const sortDir = sort.startsWith('-') ? 'desc' : 'asc';
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [drawerError, setDrawerError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importStep, setImportStep] = useState(1);
  const [importFile, setImportFile] = useState(null);
  const [importError, setImportError] = useState('');
  const [createMissingProjects, setCreateMissingProjects] = useState(false);
  const [dryRunResult, setDryRunResult] = useState(null);
  const prevActionRef = useRef(null);

  const projectsQuery = useQuery({
    queryKey: ['projects', 'list'],
    queryFn: () => fetchProjects({ page: 1, limit: 100 }),
    enabled: !isMockMode,
  });

  const projects = useMemo(
    () => (isMockMode ? mockProjects : (projectsQuery.data?.items ?? [])),
    [isMockMode, mockProjects, projectsQuery.data]
  );

  const costsQuery = useQuery({
    queryKey: [
      'costs',
      {
        from: fromDate,
        to: toDate,
        project: projectFilter,
        provider: providerFilter,
        environment: envFilter,
        q: queryFilter,
        sort,
        page,
        limit: PAGE_SIZE,
      },
    ],
    queryFn: () =>
      fetchCosts({
        from: fromDate,
        to: toDate,
        project: projectFilter,
        provider: providerFilter,
        environment: envFilter,
        q: queryFilter,
        sort,
        page,
        limit: PAGE_SIZE,
      }),
    enabled: !isMockMode,
    placeholderData: keepPreviousData,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(costFormSchema),
    defaultValues: {
      project: '',
      provider: 'AWS',
      service: '',
      environment: 'prod',
      date: getTodayUtcIso(),
      amount: '',
      notes: '',
    },
  });

  const updateUrlParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === null || value === '') {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      }
      if (resetPage && !Object.prototype.hasOwnProperty.call(updates, 'page')) {
        next.delete('page');
      } else if (next.get('page') === '1') {
        next.delete('page');
      }
      if (next.get('sort') === '-date') {
        next.delete('sort');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const clearFilters = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    ['from', 'to', 'project', 'provider', 'environment', 'q', 'sort', 'page'].forEach((k) =>
      next.delete(k)
    );
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const action = searchParams.get('action');
    if (action === prevActionRef.current) {
      return;
    }
    prevActionRef.current = action;
    if (action === 'add') {
      setEditingEntry(null);
      setDrawerError('');
      reset({
        project: projectFilter || projects[0]?.id || '',
        provider: 'AWS',
        service: '',
        environment: 'prod',
        date: isMockMode ? '2026-12-19' : getTodayUtcIso(),
        amount: '',
        notes: '',
      });
      setDrawerOpen(true);
    } else if (action === 'import') {
      setImportStep(1);
      setImportFile(null);
      setImportError('');
      setDryRunResult(null);
      setCreateMissingProjects(false);
      setImportOpen(true);
    }
  }, [searchParams, projectFilter, projects, isMockMode, reset]);

  useEffect(() => {
    if (drawerOpen && !editingEntry && projects.length > 0 && !getValues('project')) {
      setValue('project', projectFilter || projects[0].id);
    }
  }, [drawerOpen, editingEntry, projects, projectFilter, getValues, setValue]);

  // Mock filtering/pagination fallback (used only when VITE_USE_MOCKS=true)
  const mockFiltered = useMemo(() => {
    if (!isMockMode) return [];
    return mockCosts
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
    isMockMode,
    mockCosts,
    fromDate,
    toDate,
    projectFilter,
    providerFilter,
    envFilter,
    queryFilter,
    sortKey,
    sortDir,
  ]);

  const totalCount = isMockMode ? mockFiltered.length : (costsQuery.data?.meta?.total ?? 0);
  const totalPages = Math.max(
    1,
    isMockMode
      ? Math.ceil(mockFiltered.length / PAGE_SIZE)
      : (costsQuery.data?.meta?.totalPages ?? 1)
  );
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    const queryResolved = isMockMode || (!costsQuery.isLoading && !costsQuery.isFetching);
    if (queryResolved && page > totalPages) {
      updateUrlParams({ page: totalPages }, { resetPage: false });
    }
  }, [isMockMode, costsQuery.isLoading, costsQuery.isFetching, page, totalPages, updateUrlParams]);

  const pageItems = useMemo(() => {
    const rawEntries = isMockMode
      ? mockFiltered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
      : (costsQuery.data?.items ?? []);
    return rawEntries.map(normalizeCostRow);
  }, [isMockMode, mockFiltered, safePage, costsQuery.data]);
  const totalAmount = isMockMode
    ? mockFiltered.reduce((sum, item) => sum + item.amount, 0)
    : (costsQuery.data?.meta?.totalAmount ?? 0);

  const startIndex = totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, totalCount);
  const hasActiveFilters = Boolean(
    fromDate || toDate || projectFilter || providerFilter || envFilter || queryFilter
  );

  const invalidateWorkspaceData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['costs'] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['alerts'] });
  }, [queryClient]);

  const saveCostMutation = useMutation({
    mutationFn: ({ id, payload }) => (id ? updateCost(id, payload) : createCost(payload)),
    onSuccess: () => {
      invalidateWorkspaceData();
    },
  });

  const deleteCostMutation = useMutation({
    mutationFn: (id) => deleteCost(id),
    onSuccess: () => {
      invalidateWorkspaceData();
    },
  });

  const importMutation = useMutation({
    mutationFn: (args) => importCosts(args),
  });

  const openAddDrawer = () => {
    setEditingEntry(null);
    setDrawerError('');
    reset({
      project: projectFilter || projects[0]?.id || '',
      provider: 'AWS',
      service: '',
      environment: 'prod',
      date: isMockMode ? '2026-12-19' : getTodayUtcIso(),
      amount: '',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (entry) => {
    const normalized = normalizeCostRow(entry);
    setEditingEntry(normalized);
    setDrawerError('');
    reset({
      project: normalized.projectId,
      provider: normalized.provider,
      service: normalized.service,
      environment: normalized.environment,
      date: normalized.date,
      amount: normalized.amount,
      notes: normalized.notes || '',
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

  const openInspector = (rawRow) => {
    const row = normalizeCostRow(rawRow);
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

  const onSaveCost = async (values) => {
    setDrawerError('');

    if (isMockMode) {
      const proj = projects.find((p) => p.id === values.project);
      if (editingEntry) {
        const updated = {
          ...editingEntry,
          ...values,
          projectId: values.project,
          projectName: proj?.name || editingEntry.projectName,
        };
        setMockCosts((prev) => prev.map((c) => (c.id === editingEntry.id ? updated : c)));
        if (inspector?.entryId === editingEntry.id) {
          openInspector(updated);
        }
        addToast({ title: 'Updated', message: `${values.service} entry saved.`, tone: 'success' });
      } else {
        setMockCosts((prev) => [
          {
            id: `cost-${Date.now()}`,
            ...values,
            projectId: values.project,
            projectName: proj?.name || 'Project',
            source: 'manual',
          },
          ...prev,
        ]);
        addToast({ title: 'Added', message: `${values.service} cost recorded.`, tone: 'success' });
      }
      setDrawerOpen(false);
      closeActionParam();
      return;
    }

    try {
      const saved = await saveCostMutation.mutateAsync({
        id: editingEntry?.id,
        payload: values,
      });
      if (editingEntry && inspector?.entryId === editingEntry.id && saved) {
        openInspector(saved);
      }
      addToast({
        title: editingEntry ? 'Updated' : 'Added',
        message: editingEntry ? `${values.service} entry saved.` : `${values.service} cost recorded.`,
        tone: 'success',
      });
      setDrawerOpen(false);
      closeActionParam();
    } catch (err) {
      const unmapped = applyServerErrors(err, setError, COST_FIELDS);
      if (unmapped) {
        setDrawerError(unmapped);
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    if (isMockMode) {
      setMockCosts((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (inspector?.entryId === deleteTarget.id) {
        setInspector?.(null);
      }
      setDeleteTarget(null);
      addToast({ title: 'Deleted', message: 'Cost entry removed.', tone: 'success' });
      return;
    }

    try {
      await deleteCostMutation.mutateAsync(deleteTarget.id);
      if (inspector?.entryId === deleteTarget.id) {
        setInspector?.(null);
      }
      setDeleteTarget(null);
      addToast({ title: 'Deleted', message: 'Cost entry removed.', tone: 'success' });
    } catch (err) {
      addToast({
        title: 'Delete failed',
        message: err?.message || 'Unable to delete cost entry.',
        tone: 'danger',
      });
    }
  };

  const handleSort = (key) => {
    const nextSort = sortKey === key ? (sortDir === 'desc' ? key : `-${key}`) : `-${key}`;
    updateUrlParams({ sort: nextSort });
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

  const handleDownloadTemplate = async () => {
    if (isMockMode) {
      addToast({
        title: 'Template',
        message: 'Downloaded costline-import-template.csv',
        tone: 'primary',
      });
      return;
    }

    try {
      const blob = await downloadImportTemplate();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'costline-import-template.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      addToast({
        title: 'Template',
        message: 'Downloaded costline-import-template.csv',
        tone: 'primary',
      });
    } catch (err) {
      addToast({
        title: 'Download failed',
        message: err?.message || 'Could not download CSV template.',
        tone: 'danger',
      });
    }
  };

  const runDryRun = async () => {
    setImportError('');
    if (!importFile) return;

    if (isMockMode) {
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
      return;
    }

    try {
      const report = await importMutation.mutateAsync({
        file: importFile,
        dryRun: true,
        createMissingProjects,
      });
      setDryRunResult(report);
      setImportStep(2);
    } catch (err) {
      setImportError(err?.message || 'CSV validation failed.');
    }
  };

  const confirmImport = async () => {
    setImportError('');
    if (!importFile) return;

    if (isMockMode) {
      setMockCosts((prev) => [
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
      return;
    }

    try {
      const report = await importMutation.mutateAsync({
        file: importFile,
        dryRun: false,
        createMissingProjects,
      });
      invalidateWorkspaceData();
      setImportOpen(false);
      setImportStep(1);
      setImportFile(null);
      setDryRunResult(null);
      closeActionParam();
      addToast({
        title: 'CSV Imported',
        message: `${report?.imported ?? 0} valid entries added to ledger.`,
        tone: 'success',
      });
    } catch (err) {
      setImportError(err?.message || 'CSV import failed.');
      addToast({
        title: 'Import failed',
        message: err?.message || 'CSV import failed.',
        tone: 'danger',
      });
    }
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

  const isLoadingPage = !isMockMode && (costsQuery.isLoading || projectsQuery.isLoading);
  const isErrorPage = !isMockMode && (costsQuery.isError || projectsQuery.isError);
  const pageErrorMessage = costsQuery.error?.message || projectsQuery.error?.message;
  const isTrulyEmpty = !isLoadingPage && !isErrorPage && !hasActiveFilters && totalCount === 0;
  const noProjectsAvailable =
    !editingEntry && (isMockMode ? projects.length === 0 : !projectsQuery.isLoading && projects.length === 0);

  return (
    <>
      <PageStateFrame
        eyebrow="02 / CLOUD FINANCE"
      title="COST LEDGER"
      subtitle="Review, filter, and record every cloud charge."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={pageErrorMessage}
      onRetry={() => {
        costsQuery.refetch();
        projectsQuery.refetch();
      }}
      isEmpty={isTrulyEmpty}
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
              setCreateMissingProjects(false);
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
      <Card
        title="Filter Costs"
        headerVariant="accent"
        headerMeta="INR LEDGER"
        action={
          hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          )
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
          <div className="xl:col-span-2">
            <DateRange
              label="Date Range"
              from={fromDate}
              to={toDate}
              onFromChange={(val) => updateUrlParams({ from: val })}
              onToChange={(val) => updateUrlParams({ to: val })}
            />
          </div>
          <Select
            label="Project"
            value={projectFilter}
            onChange={(e) => updateUrlParams({ project: e.target.value })}
            placeholder="All projects"
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Select
            label="Provider"
            value={providerFilter}
            onChange={(e) => updateUrlParams({ provider: e.target.value })}
            placeholder="All providers"
            options={['AWS', 'GCP', 'Azure', 'Other'].map((p) => ({ value: p, label: p }))}
          />
          <Select
            label="Environment"
            value={envFilter}
            onChange={(e) => updateUrlParams({ environment: e.target.value })}
            placeholder="All envs"
            options={['prod', 'staging', 'dev'].map((env) => ({ value: env, label: env }))}
          />
          <Input
            label="Search"
            placeholder="Search costs"
            value={queryFilter}
            onChange={(e) => updateUrlParams({ q: e.target.value })}
          />
        </div>
      </Card>

      {pageItems.length === 0 ? (
        <EmptyState
          title="No matching cost entries"
          description="Try clearing or adjusting your active filters."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <>
          {/* Cobalt-headed Cost Entries Table Card */}
          <Card
            title="Cost Entries"
            headerVariant="primary"
            headerMeta={`${String(startIndex).padStart(2, '0')}–${String(endIndex).padStart(2, '0')} / ${String(totalCount).padStart(2, '0')} ENTRIES`}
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
              {String(totalCount).padStart(2, '0')}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="border-[2px] shadow-hard-sm min-w-[40px]"
                disabled={safePage <= 1}
                aria-label="Previous page"
                onClick={() => updateUrlParams({ page: Math.max(1, safePage - 1) }, { resetPage: false })}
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
                onClick={() =>
                  updateUrlParams({ page: Math.min(totalPages, safePage + 1) }, { resetPage: false })
                }
              >
                ›
              </Button>
            </div>
          </div>
        </>
      )}
    </PageStateFrame>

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
            <Button
              variant="primary"
              type="submit"
              form="cost-drawer-form"
              disabled={noProjectsAvailable}
              loading={isSubmitting || saveCostMutation.isPending}
            >
              {editingEntry ? 'Save changes' : 'Save cost'}
            </Button>
          </>
        }
      >
        <p className="font-body text-sm text-text/85 mb-4">
          Record a charge in your workspace ledger.
        </p>

        {noProjectsAvailable && (
          <div
            role="alert"
            className="mb-4 bg-accent/25 border-[3px] border-border shadow-hard-sm p-3 flex flex-col gap-2"
          >
            <p className="font-mono text-xs font-semibold text-text">
              No projects found. Create a project first before recording a cost entry.
            </p>
            <Link
              to="/app/projects"
              onClick={() => {
                setDrawerOpen(false);
                closeActionParam();
              }}
              className="font-mono text-xs font-semibold uppercase text-primary underline self-start"
            >
              Go to Projects →
            </Link>
          </div>
        )}

        {drawerError && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-4 bg-surface border-[3px] border-danger shadow-hard-sm p-3 flex items-start gap-2.5"
          >
            <AlertTriangle
              className="h-5 w-5 text-danger shrink-0 mt-0.5"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <p className="font-mono text-xs font-semibold text-danger">{drawerError}</p>
          </div>
        )}

        <form
          id="cost-drawer-form"
          onSubmit={handleSubmit(onSaveCost)}
          noValidate
          className="flex flex-col gap-4"
        >
          <Select
            label="Project"
            required
            placeholder="Select a project"
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
            error={errors.project?.message}
            {...register('project')}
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
        loading={deleteCostMutation.isPending}
        onConfirm={handleConfirmDelete}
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
              <Button
                variant="ghost"
                onClick={() => {
                  setImportOpen(false);
                  closeActionParam();
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!importFile}
                loading={importMutation.isPending}
                onClick={runDryRun}
              >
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
                loading={importMutation.isPending}
                onClick={confirmImport}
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
                  aria-label="CSV file upload"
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
                  onClick={handleDownloadTemplate}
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
            {dryRunResult.errors?.length > 0 ? (
              <Table
                caption="CSV dry-run row errors"
                rowKey={(r, idx) => `${r.row}-${r.field}-${idx}`}
                columns={[
                  { key: 'row', label: 'Row' },
                  { key: 'field', label: 'Field' },
                  { key: 'message', label: 'Message' },
                ]}
                data={dryRunResult.errors}
              />
            ) : (
              <p className="font-body text-sm text-success font-medium">
                All rows passed validation with zero errors.
              </p>
            )}
          </div>
        )}

        {importStep === 3 && dryRunResult && (
          <div className="bg-surface-2 border-[2px] border-border p-4 flex flex-col gap-2">
            <p className="font-display font-black uppercase text-base">Ready to commit</p>
            <p className="font-body text-base">
              {dryRunResult.valid} valid rows from <strong>{importFile?.name}</strong> will be
              inserted. {dryRunResult.invalid} invalid rows will be skipped.
            </p>
            {importError && (
              <p role="alert" className="font-mono text-xs text-danger mt-2">
                {importError}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

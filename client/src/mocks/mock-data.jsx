import { createContext, useCallback, useContext, useMemo, useState } from 'react';

export const INITIAL_WORKSPACE = {
  id: 'ws-acme',
  name: 'Acme Cloud',
  currency: 'INR',
  spikeAlertMultiplier: 2,
  spikeAlertMinimumAmount: 1847.85,
};

export const INITIAL_USER = {
  id: 'usr-asha',
  name: 'Asha Rao',
  email: 'asha@acme.in',
  role: 'admin',
};

export const INITIAL_PROJECTS = [
  {
    id: 'proj-web',
    name: 'web-app',
    description: 'Customer-facing API and React web cluster',
    monthSpend: 425000.0,
    priorMonthSpend: { '2026-11': 380000.0, '2026-10': 320000.0 },
  },
  {
    id: 'proj-pipe',
    name: 'data-pipeline',
    description: 'Nightly ETL jobs and BigQuery analytics warehouse',
    monthSpend: 560000.0,
    priorMonthSpend: { '2026-11': 495000.0, '2026-10': 420000.0 },
  },
  {
    id: 'proj-ml',
    name: 'ml-experiments',
    description: 'Training sandboxes and inference endpoints',
    monthSpend: 168106.72,
    priorMonthSpend: { '2026-11': 149800.0, '2026-10': 136200.0 },
  },
];

export function getProjectSpendForMonth(project, month) {
  if (!month || month === '2026-12') {
    return project.monthSpend ?? 0;
  }
  return project.priorMonthSpend?.[month] ?? 0;
}

export const INITIAL_COSTS = [
  {
    id: 'cost-1',
    date: '2026-12-19',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    provider: 'GCP',
    service: 'BigQuery',
    environment: 'prod',
    amount: 145200.5,
    notes: 'Full-table backfill query spike',
    source: 'manual',
  },
  {
    id: 'cost-2',
    date: '2026-12-18',
    projectId: 'proj-web',
    projectName: 'web-app',
    provider: 'AWS',
    service: 'EC2',
    environment: 'prod',
    amount: 98450.22,
    notes: 'Primary production ASG instances',
    source: 'demo',
  },
  {
    id: 'cost-3',
    date: '2026-12-17',
    projectId: 'proj-web',
    projectName: 'web-app',
    provider: 'AWS',
    service: 'RDS',
    environment: 'prod',
    amount: 64200.0,
    notes: 'Multi-AZ PostgreSQL primary',
    source: 'demo',
  },
  {
    id: 'cost-4',
    date: '2026-12-16',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    provider: 'Azure',
    service: 'Azure VM',
    environment: 'dev',
    amount: 48900.0,
    notes: 'GPU training cluster NC6',
    source: 'csv',
  },
  {
    id: 'cost-5',
    date: '2026-12-15',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    provider: 'GCP',
    service: 'Compute Engine',
    environment: 'staging',
    amount: 31800.0,
    notes: 'Staging Spark workers',
    source: 'demo',
  },
  {
    id: 'cost-6',
    date: '2026-12-14',
    projectId: 'proj-web',
    projectName: 'web-app',
    provider: 'AWS',
    service: 'S3',
    environment: 'prod',
    amount: 18450.0,
    notes: 'Static assets and audit logs',
    source: 'csv',
  },
  {
    id: 'cost-7',
    date: '2026-12-13',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    provider: 'Other',
    service: 'Weights & Biases',
    environment: 'dev',
    amount: 12400.0,
    notes: 'Experiment tracking seats',
    source: 'manual',
  },
  {
    id: 'cost-8',
    date: '2026-12-12',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    provider: 'AWS',
    service: 'S3',
    environment: 'prod',
    amount: 27950.0,
    notes: 'Raw event lake ingestion',
    source: 'demo',
  },
  {
    id: 'cost-9',
    date: '2026-11-24',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    provider: 'Azure',
    service: 'Azure VM',
    environment: 'dev',
    amount: 48900.0,
    notes: 'November training sweep spike',
    source: 'demo',
  },
  {
    id: 'cost-10',
    date: '2026-11-18',
    projectId: 'proj-web',
    projectName: 'web-app',
    provider: 'AWS',
    service: 'EC2',
    environment: 'prod',
    amount: 91200.0,
    notes: 'November web cluster compute',
    source: 'demo',
  },
  {
    id: 'cost-11',
    date: '2026-10-20',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    provider: 'GCP',
    service: 'BigQuery',
    environment: 'prod',
    amount: 84500.0,
    notes: 'October quarterly rollup queries',
    source: 'demo',
  },
];

export const INITIAL_BUDGETS = [
  { id: 'bud-1', projectId: 'proj-web', projectName: 'web-app', month: '2026-12', budget: 500000 },
  {
    id: 'bud-2',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    month: '2026-12',
    budget: 500000,
  },
  {
    id: 'bud-3',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    month: '2026-12',
    budget: 310000,
  },
  { id: 'bud-4', projectId: 'proj-web', projectName: 'web-app', month: '2026-11', budget: 450000 },
  {
    id: 'bud-5',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    month: '2026-11',
    budget: 480000,
  },
  {
    id: 'bud-6',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    month: '2026-11',
    budget: 280000,
  },
];

export const INITIAL_ALERTS = [
  {
    id: 'alt-1',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    type: 'spike',
    severity: 'critical',
    month: '2026-12',
    day: '2026-12-19',
    status: 'open',
    message: 'Daily spend spike on data-pipeline: ₹1,45,200.50 vs 7-day avg ₹36,420.00',
  },
  {
    id: 'alt-2',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    type: 'budget_100',
    severity: 'critical',
    month: '2026-12',
    day: null,
    status: 'open',
    message: 'data-pipeline exceeded 100% (112.0%) of its 2026-12 budget',
  },
  {
    id: 'alt-3',
    projectId: 'proj-web',
    projectName: 'web-app',
    type: 'budget_80',
    severity: 'warning',
    month: '2026-12',
    day: null,
    status: 'open',
    message: 'web-app reached 85.0% of its 2026-12 budget',
  },
  {
    id: 'alt-4',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    type: 'spike',
    severity: 'critical',
    month: '2026-11',
    day: '2026-11-24',
    status: 'acknowledged',
    message: 'Daily spend spike on ml-experiments: ₹48,900.00 vs 7-day avg ₹14,200.00',
  },
];

export const INITIAL_SAVINGS = [
  {
    id: 'sav-1',
    projectId: 'proj-web',
    projectName: 'web-app',
    title: 'Purchase 1-year Compute Savings Plan',
    description: 'Commit baseline production EC2 capacity to save 28% monthly.',
    estimatedMonthlySaving: 42500,
    status: 'open',
  },
  {
    id: 'sav-2',
    projectId: 'proj-pipe',
    projectName: 'data-pipeline',
    title: 'Partition and cluster BigQuery event tables',
    description: 'Eliminate full-table scans on daily ETL backfill runs.',
    estimatedMonthlySaving: 68000,
    status: 'in_progress',
  },
  {
    id: 'sav-3',
    projectId: 'proj-ml',
    projectName: 'ml-experiments',
    title: 'Auto-stop dev GPU VMs after 19:00 IST',
    description: 'Schedule nightly shutdowns on non-production training nodes.',
    estimatedMonthlySaving: 19500,
    status: 'done',
  },
];

export const INITIAL_USERS = [
  { id: 'usr-asha', name: 'Asha Rao', email: 'asha@acme.in', role: 'admin', createdAt: '2026-10-01' },
  { id: 'usr-rohan', name: 'Rohan Mehta', email: 'rohan@acme.in', role: 'member', createdAt: '2026-10-14' },
  { id: 'usr-meera', name: 'Meera Nair', email: 'meera@acme.in', role: 'member', createdAt: '2026-11-02' },
];

export const MOCK_TREND_6M = [
  { month: '2026-07', totalAmount: 785000 },
  { month: '2026-08', totalAmount: 842000 },
  { month: '2026-09', totalAmount: 910400 },
  { month: '2026-10', totalAmount: 876200 },
  { month: '2026-11', totalAmount: 1024800 },
  { month: '2026-12', totalAmount: 1153106.72 },
];

export const MOCK_DAILY_DEC = [
  { date: '2026-12-01', totalAmount: 42000 },
  { date: '2026-12-03', totalAmount: 46500 },
  { date: '2026-12-05', totalAmount: 41200 },
  { date: '2026-12-07', totalAmount: 49800 },
  { date: '2026-12-09', totalAmount: 52100 },
  { date: '2026-12-11', totalAmount: 47900 },
  { date: '2026-12-13', totalAmount: 55400 },
  { date: '2026-12-15', totalAmount: 51200 },
  { date: '2026-12-17', totalAmount: 64200 },
  { date: '2026-12-19', totalAmount: 145200.5 },
];

export const MOCK_TOP_DRIVERS = [
  { provider: 'GCP', service: 'BigQuery', project: 'data-pipeline', totalAmount: 382400, changePercent: 24.5 },
  { provider: 'AWS', service: 'EC2', project: 'web-app', totalAmount: 294500, changePercent: 8.2 },
  { provider: 'AWS', service: 'RDS', project: 'web-app', totalAmount: 162100, changePercent: -3.4 },
  { provider: 'Azure', service: 'Azure VM', project: 'ml-experiments', totalAmount: 148200, changePercent: 14.0 },
  { provider: 'AWS', service: 'S3', project: 'data-pipeline', totalAmount: 96400, changePercent: 5.1 },
];

const MockStoreContext = createContext(null);

export function MockStoreProvider({ children }) {
  const [workspace, setWorkspace] = useState(INITIAL_WORKSPACE);
  const [user, setUser] = useState(INITIAL_USER);
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [costs, setCosts] = useState(INITIAL_COSTS);
  const [budgets, setBudgets] = useState(INITIAL_BUDGETS);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [savings, setSavings] = useState(INITIAL_SAVINGS);
  const [users, setUsers] = useState(INITIAL_USERS);

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'open').length,
    [alerts]
  );

  const acknowledgeAlert = useCallback((id) => {
    setAlerts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'acknowledged' } : item))
    );
  }, []);

  const resetDemoData = useCallback(() => {
    setCosts((prev) => prev.filter((c) => c.source !== 'demo'));
  }, []);

  const loadDemoData = useCallback(() => {
    setWorkspace(INITIAL_WORKSPACE);
    setProjects(INITIAL_PROJECTS);
    setCosts(INITIAL_COSTS);
    setBudgets(INITIAL_BUDGETS);
    setAlerts(INITIAL_ALERTS);
    setSavings(INITIAL_SAVINGS);
  }, []);

  const value = useMemo(
    () => ({
      workspace,
      setWorkspace,
      user,
      setUser,
      projects,
      setProjects,
      costs,
      setCosts,
      budgets,
      setBudgets,
      alerts,
      setAlerts,
      openAlertsCount,
      acknowledgeAlert,
      savings,
      setSavings,
      users,
      setUsers,
      loadDemoData,
      resetDemoData,
    }),
    [
      workspace,
      user,
      projects,
      costs,
      budgets,
      alerts,
      openAlertsCount,
      acknowledgeAlert,
      savings,
      users,
      loadDemoData,
      resetDemoData,
    ]
  );

  return <MockStoreContext.Provider value={value}>{children}</MockStoreContext.Provider>;
}

export function useMockStore() {
  const ctx = useContext(MockStoreContext);
  if (!ctx) {
    throw new Error('useMockStore must be used within a MockStoreProvider');
  }
  return ctx;
}

import {
  AlertTriangle,
  BarChart3,
  Bell,
  FileText,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Palette,
  PiggyBank,
  Plus,
  ReceiptIndianRupee,
  Search,
  Settings,
  Sun,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { fetchOpenAlertsCount } from '../../api/alerts';
import { useAuth } from '../../features/auth/auth-context';
import { useTheme } from '../../hooks/use-theme';
import { useMockStore } from '../../mocks/mock-data';
import { ChangePasswordModal } from '../auth/change-password-modal';
import { Badge, CommandPalette } from '../ui';

const ICON_PROPS = {
  className: 'h-5 w-5 shrink-0',
  strokeWidth: 2,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': true,
};

function getInitials(name) {
  return String(name || 'CL')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export function AppShell() {
  const { user, isMockMode, logout, isLoggingOut } = useAuth();
  const mockStore = useMockStore();
  const { theme, toggleTheme } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [inspector, setInspector] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  const alertsCountQuery = useQuery({
    queryKey: ['alerts', 'count'],
    queryFn: fetchOpenAlertsCount,
    enabled: !isMockMode && Boolean(user),
  });

  const workspaceName =
    (typeof user?.workspace === 'object' && user.workspace?.name) ||
    (isMockMode ? mockStore.workspace.name : 'Workspace');
  const workspaceCurrency =
    (typeof user?.workspace === 'object' && user.workspace?.currency) ||
    (isMockMode ? mockStore.workspace.currency : 'INR');
  const openAlertsCount = isMockMode ? mockStore.openAlertsCount : (alertsCountQuery.data ?? 0);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setInspector(null);
    setMoreOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = useMemo(() => {
    const items = [
      { to: '/app/overview', label: 'Overview', icon: <LayoutDashboard {...ICON_PROPS} /> },
      { to: '/app/costs', label: 'Costs', icon: <ReceiptIndianRupee {...ICON_PROPS} /> },
      { to: '/app/projects', label: 'Projects', icon: <FolderKanban {...ICON_PROPS} /> },
      { to: '/app/budgets', label: 'Budgets', icon: <Wallet {...ICON_PROPS} /> },
      {
        to: '/app/alerts',
        label: 'Alerts',
        icon: <Bell {...ICON_PROPS} />,
        badge: openAlertsCount,
      },
      { to: '/app/savings', label: 'Savings', icon: <PiggyBank {...ICON_PROPS} /> },
      { to: '/app/reports', label: 'Reports', icon: <FileText {...ICON_PROPS} /> },
    ];

    if (isAdmin) {
      items.push({ to: '/app/team', label: 'Team', icon: <Users {...ICON_PROPS} /> });
    }

    items.push({ to: '/app/settings', label: 'Settings', icon: <Settings {...ICON_PROPS} /> });

    if (import.meta.env.DEV) {
      items.push({ to: '/styleguide', label: 'Styleguide', icon: <Palette {...ICON_PROPS} /> });
    }

    return items;
  }, [openAlertsCount, isAdmin]);

  const commands = useMemo(
    () => [
      ...navItems.map((item) => ({
        id: `nav-${item.to}`,
        label: item.label,
        group: 'Page',
        keywords: `go to ${item.label}`,
        icon: item.icon,
        onSelect: () => navigate(item.to),
      })),
      {
        id: 'act-add-cost',
        label: 'Add cost',
        group: 'Action',
        keywords: 'create manual expense cost',
        icon: <Plus {...ICON_PROPS} />,
        onSelect: () => navigate('/app/costs?action=add'),
      },
      {
        id: 'act-import-csv',
        label: 'Import CSV',
        group: 'Action',
        keywords: 'upload csv wizard',
        icon: <Upload {...ICON_PROPS} />,
        onSelect: () => navigate('/app/costs?action=import'),
      },
      {
        id: 'act-toggle-theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        group: 'Theme',
        keywords: 'dark light mode appearance',
        icon: theme === 'dark' ? <Sun {...ICON_PROPS} /> : <Moon {...ICON_PROPS} />,
        onSelect: toggleTheme,
      },
      ...(isMockMode
        ? [
            {
              id: 'act-demo',
              label: 'Reload Demo Data',
              group: 'Action',
              keywords: 'seed mock demo',
              icon: <BarChart3 {...ICON_PROPS} />,
              onSelect: () => mockStore.loadDemoData(),
            },
          ]
        : []),
      {
        id: 'act-error-state',
        label: 'Preview Error State (?state=error)',
        group: 'Debug',
        keywords: 'state error mock',
        icon: <AlertTriangle {...ICON_PROPS} />,
        onSelect: () => navigate(`${location.pathname}?state=error`),
      },
    ],
    [navItems, navigate, theme, toggleTheme, isMockMode, mockStore, location.pathname]
  );

  const mobilePrimary = navItems.slice(0, 4);
  const mobileMore = navItems.slice(4);
  const initials = getInitials(user?.name);

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      {/* Desktop & Mobile Top Masthead (72px on desktop matching Figma) */}
      <header className="h-[72px] shrink-0 bg-surface border-b-[3px] border-border px-4 md:px-7 flex items-center justify-between gap-3 no-print">
        <Link to="/app/overview" className="inline-flex items-center gap-2.5 shrink-0">
          <span className="bg-accent text-on-accent border-[2px] border-border p-1.5 inline-flex items-center justify-center">
            <BarChart3
              className="h-5 w-5"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
          </span>
          <span className="font-display font-black uppercase tracking-[-0.02em] text-[1.4rem] text-text">
            COSTLINE
          </span>
        </Link>

        <div className="flex items-center gap-3 min-w-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 font-display font-black text-xs uppercase tracking-[0.02em] px-2.5 py-1.5">
            {workspaceName}
          </span>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette (Ctrl+K)"
            className="min-h-[44px] bg-surface-2 border-[2px] border-border px-3 flex items-center gap-2.5 text-text hover:bg-surface cursor-pointer"
          >
            <Search
              className="h-4 w-4 shrink-0"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span className="hidden sm:inline font-body text-sm text-text/90">Find anything</span>
            <kbd className="hidden sm:inline-block font-mono text-xs font-medium text-text/80">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-surface text-text border-[2px] border-border hover:bg-accent hover:text-on-accent cursor-pointer"
          >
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
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              aria-label={`Account menu (${user?.name || 'User'})`}
              className="min-h-[44px] px-3 bg-accent text-on-accent border-[2px] border-border inline-flex items-center gap-1.5 font-mono text-xs font-semibold cursor-pointer"
            >
              <span>{initials}</span>
              <span aria-hidden="true">▾</span>
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-12 z-30 w-60 bg-surface border-[2px] border-border shadow-hard p-2 flex flex-col gap-1"
              >
                <div className="px-2.5 py-2 border-b border-border/30 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold truncate">{user?.name}</p>
                    <p className="font-mono text-[0.7rem] text-text/75 truncate">{user?.email}</p>
                  </div>
                  <Badge value={user?.role} />
                </div>
                {isMockMode && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      mockStore.setUser((prev) => ({
                        ...prev,
                        role: prev.role === 'admin' ? 'member' : 'admin',
                      }));
                      setUserMenuOpen(false);
                    }}
                    className="min-h-[40px] px-2.5 text-left font-mono text-xs uppercase hover:bg-surface-2 cursor-pointer"
                  >
                    Switch role ({user?.role === 'admin' ? 'to Member' : 'to Admin'})
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setChangePasswordOpen(true);
                  }}
                  className="min-h-[40px] px-2.5 text-left font-mono text-xs uppercase text-text hover:bg-surface-2 inline-flex items-center gap-2 cursor-pointer"
                >
                  <KeyRound
                    className="h-4 w-4"
                    strokeWidth={2}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                    aria-hidden="true"
                  />
                  <span>Change password</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isLoggingOut}
                  onClick={() => {
                    setUserMenuOpen(false);
                    logout();
                  }}
                  className="min-h-[40px] px-2.5 text-left font-mono text-xs uppercase text-danger hover:bg-surface-2 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <LogOut
                    className="h-4 w-4"
                    strokeWidth={2}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                    aria-hidden="true"
                  />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body Row: Desktop 186px Tool Rail + Main Canvas + Optional 320px Inspector */}
      <div className="flex-1 flex min-w-0">
        <aside
          aria-label="Workspace tool rail"
          className="hidden md:flex flex-col w-[186px] shrink-0 bg-surface-2 border-r-[2px] border-border p-3.5 gap-1.5 no-print"
        >
          <p className="font-mono text-[0.7rem] font-medium uppercase tracking-[0.04em] text-primary px-1 pb-1">
            01 / WORKSPACE
          </p>

          <nav aria-label="Primary" className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'min-h-[44px] px-2.5 py-2 flex items-center gap-2.5 border-[2px] transition-colors duration-150',
                    isActive
                      ? 'bg-accent text-on-accent border-border'
                      : 'bg-transparent text-text border-transparent hover:border-border hover:bg-surface',
                  ].join(' ')
                }
              >
                {item.icon}
                <span className="font-display font-black text-[0.8125rem] tracking-[-0.01em] flex-1 truncate">
                  {item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    aria-label={`${item.badge} open alerts`}
                    className="px-1.5 py-0.5 bg-danger text-on-primary font-mono text-[0.65rem] font-medium leading-none"
                  >
                    {String(item.badge).padStart(2, '0')}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="mt-3 pt-3 border-t border-border/50 px-1 flex flex-col gap-0.5">
            <span className="font-mono text-[0.7rem] font-medium uppercase text-text truncate">
              {workspaceName}
            </span>
            <span className="font-mono text-[0.65rem] uppercase text-primary">
              {isMockMode ? 'DEMO WORKSPACE' : 'WORKSPACE'} · {workspaceCurrency}
            </span>
          </div>
        </aside>

        <div className="flex-1 flex flex-col lg:flex-row min-w-0 pb-20 md:pb-0">
          <main id="main-content" className="flex-1 min-w-0 p-6 md:px-7 md:py-6">
            <Outlet context={{ inspector, setInspector }} />
          </main>

          {inspector && (
            <aside
              aria-label="Details inspector"
              className="fixed inset-x-0 bottom-16 z-30 max-h-[65vh] overflow-y-auto bg-surface border-t-[3px] border-border shadow-hard-lg md:bottom-0 lg:static lg:z-auto lg:max-h-none lg:w-[320px] lg:shrink-0 lg:border-t-0 lg:border-l-[3px] lg:shadow-none no-print"
            >
              <div className="flex items-start justify-between gap-2 bg-accent text-on-accent border-b-[2px] border-border px-4 py-3">
                <div>
                  <p className="font-mono text-[0.65rem] uppercase tracking-[0.04em]">
                    COST LEDGER / RECORD
                  </p>
                  <h2 className="font-display font-black uppercase text-lg tracking-[-0.02em]">
                    {inspector.title || 'Cost Details'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspector(null)}
                  aria-label="Close inspector"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center border-[2px] border-border bg-surface text-text shadow-hard-sm hover:bg-surface-2 cursor-pointer"
                >
                  <X
                    className="h-4 w-4"
                    strokeWidth={2}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                    aria-hidden="true"
                  />
                </button>
              </div>
              <div className="p-4">{inspector.content}</div>
            </aside>
          )}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-surface border-t-[2px] border-border grid grid-cols-5 no-print"
      >
        {mobilePrimary.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-0.5 border-r border-border font-mono text-[0.625rem] uppercase ${
                isActive ? 'bg-accent text-on-accent font-semibold' : 'text-text'
              }`
            }
          >
            {item.icon}
            <span className="truncate max-w-[60px]">{item.label}</span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="absolute top-1 right-2 px-1 bg-danger text-on-primary font-mono text-[0.6rem] border border-border">
                {item.badge}
              </span>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          className={`flex flex-col items-center justify-center gap-0.5 font-mono text-[0.625rem] uppercase cursor-pointer ${
            moreOpen ? 'bg-primary text-on-primary' : 'text-text'
          }`}
        >
          <Menu {...ICON_PROPS} />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div
          role="dialog"
          aria-label="More pages"
          className="md:hidden fixed inset-x-0 bottom-16 z-40 bg-surface border-t-[3px] border-border shadow-hard-lg p-3 grid grid-cols-2 gap-2 no-print"
        >
          {mobileMore.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMoreOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] px-3 border-[2px] border-border flex items-center gap-2 font-mono text-xs uppercase ${
                  isActive ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />
      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
    </div>
  );
}

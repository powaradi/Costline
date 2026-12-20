import { BarChart3, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui';
import { useTheme } from '../hooks/use-theme';
import { MOCK_TREND_6M } from '../mocks/mock-data';
import { formatCompactINR, formatINR } from '../utils/format';

const ICON_PROPS = {
  className: 'h-5 w-5',
  strokeWidth: 2,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': true,
};

const MONTH_LABELS = ['JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const maxTrend = 1400000;
  const currentSpend = MOCK_TREND_6M[MOCK_TREND_6M.length - 1].totalAmount;

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      {/* Masthead */}
      <header className="h-[72px] bg-surface border-b-[3px] border-border px-6 md:px-8 flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <span className="bg-accent text-on-accent border-[2px] border-border p-1.5 inline-flex items-center justify-center">
            <BarChart3 {...ICON_PROPS} />
          </span>
          <span className="font-display font-black uppercase tracking-[-0.02em] text-[1.4rem] text-text">
            COSTLINE
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-surface-2 border-[2px] border-border cursor-pointer hover:bg-accent hover:text-on-accent"
          >
            {theme === 'dark' ? <Sun {...ICON_PROPS} /> : <Moon {...ICON_PROPS} />}
          </button>
          <Link to="/login">
            <Button variant="ghost">Log in</Button>
          </Link>
          <Link to="/register">
            <Button variant="primary">Register</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 md:px-8 py-8 flex flex-col gap-6">
        {/* Issue Masthead Strip */}
        <div className="bg-accent text-on-accent border-[3px] border-border px-4 py-2.5 flex items-center justify-between gap-4">
          <span className="font-display font-black uppercase text-sm tracking-[-0.01em]">
            THE CLOUD COST LEDGER
          </span>
          <span className="font-mono text-xs font-medium uppercase">VOL. 01 / INR</span>
        </div>

        {/* 2-Column Editorial Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-2">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.04em] text-primary">
              FINOPS FOR SMALL ENGINEERING TEAMS
            </p>
            <h1 className="font-display font-black uppercase tracking-[-0.04em] leading-[1.01] text-[2.75rem] sm:text-[3.75rem] xl:text-[4.75rem] text-text">
              KNOW YOUR <span className="text-primary">CLOUD BILL</span> BEFORE IT KNOWS YOU.
            </h1>
            <p className="font-body text-lg md:text-xl text-text/90 max-w-2xl leading-[1.35]">
              Record cloud costs, catch budget drift early, and know where to cut. One shared
              ledger for AWS, GCP, and Azure.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/register">
                <Button variant="primary" size="lg">
                  Get started
                </Button>
              </Link>
              <Link to="/app/overview">
                <Button
                  variant="ghost"
                  size="lg"
                  className="border-[3px] shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-hard-lg"
                >
                  View demo
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Sample Ledger Card (FIG. 01) */}
          <div className="lg:col-span-5 bg-surface border-[2px] border-border shadow-hard flex flex-col">
            <div className="bg-primary text-on-primary border-b-[2px] border-border px-4 py-2.5 flex items-center justify-between">
              <span className="font-display font-black uppercase text-lg">THE DECEMBER LEDGER</span>
              <span className="font-mono text-xs">FIG. 01</span>
            </div>

            <div className="p-5 flex flex-col gap-3">
              <p className="font-mono text-xs uppercase text-text/80">
                ACME CLOUD / 19 DEC 2026
              </p>
              <p className="mono-num text-4xl sm:text-[2.75rem] leading-none font-medium text-primary">
                {formatINR(currentSpend)}
              </p>
              <p className="font-body text-base text-text">Month-to-date spend</p>
              <div className="h-[2px] bg-border w-full my-1" />

              {/* 6-Month Bar Plot (Flat Cobalt + Marigold Current Month) */}
              <div className="flex gap-3 items-end pt-2">
                <div className="flex flex-col justify-between h-40 font-mono text-[0.65rem] text-text/80 text-right pr-1">
                  <span>{formatCompactINR(1500000)}</span>
                  <span>{formatCompactINR(1000000)}</span>
                  <span>{formatCompactINR(500000)}</span>
                  <span>₹0</span>
                </div>
                <div className="flex-1 grid grid-cols-6 gap-3 items-end h-40 border-b border-border pb-0">
                  {MOCK_TREND_6M.map((item, idx) => {
                    const heightPct = Math.max(12, Math.round((item.totalAmount / maxTrend) * 100));
                    const isLatest = idx === MOCK_TREND_6M.length - 1;
                    return (
                      <div key={item.month} className="h-full flex flex-col justify-end items-center">
                        <div
                          className={`w-full border border-border ${
                            isLatest ? 'bg-accent' : 'bg-primary'
                          }`}
                          style={{ height: `${heightPct}%` }}
                          title={`${item.month}: ${formatINR(item.totalAmount)}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="pl-11 grid grid-cols-6 gap-3 text-center font-mono text-[0.65rem] uppercase text-text/80">
                {MONTH_LABELS.map((label) => (
                  <span key={label}>{label}</span>
                ))}
              </div>
            </div>

            <div className="bg-accent text-on-accent border-t-[2px] border-border px-4 py-2.5 font-mono text-xs font-medium uppercase">
              03 OPEN ALERTS / 88.0% BUDGET USED
            </div>
          </div>
        </section>

        {/* 3 Product Capabilities */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <article className="bg-surface border-[2px] border-border p-5 flex flex-col gap-1.5">
            <span className="font-mono text-xs font-medium text-primary">01 /</span>
            <h2 className="font-display font-black uppercase text-lg">RECORD</h2>
            <p className="font-body text-base text-text/85">
              Import a CSV or log a charge by hand.
            </p>
          </article>

          <article className="bg-surface border-[2px] border-border p-5 flex flex-col gap-1.5">
            <span className="font-mono text-xs font-medium text-primary">02 /</span>
            <h2 className="font-display font-black uppercase text-lg">CONTROL</h2>
            <p className="font-body text-base text-text/85">
              Set project budgets and spot unusual spend.
            </p>
          </article>

          <article className="bg-surface border-[2px] border-border p-5 flex flex-col gap-1.5">
            <span className="font-mono text-xs font-medium text-primary">03 /</span>
            <h2 className="font-display font-black uppercase text-lg">REDUCE</h2>
            <p className="font-body text-base text-text/85">
              Turn savings ideas into tasks your team can close.
            </p>
          </article>
        </section>
      </main>

      <footer className="max-w-[1440px] w-full mx-auto px-6 md:px-8 py-5 flex items-center justify-between font-mono text-xs uppercase text-text/80">
        <span>COSTLINE / CLOUD COST CONTROL</span>
        <span>© 2026</span>
      </footer>
    </div>
  );
}

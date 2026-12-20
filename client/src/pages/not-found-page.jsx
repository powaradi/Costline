import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <header className="h-[72px] bg-surface border-b-[3px] border-border px-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="h-9 w-9 bg-accent border-[2px] border-border flex items-end justify-center gap-1 p-1.5">
            <span className="w-1 h-2 bg-text" />
            <span className="w-1 h-3.5 bg-text" />
            <span className="w-1 h-5 bg-text" />
          </div>
          <span className="font-display font-black text-xl tracking-tight text-text">
            COSTLINE
          </span>
        </Link>
        <Link to="/app/overview">
          <Button size="sm" variant="ghost" className="border-[2px] bg-surface">
            Workspace
          </Button>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-3xl w-full">
          <Card title="SYSTEM NOTICE" headerVariant="accent" headerMeta="ERR 404">
            <div className="flex flex-col gap-5 py-2">
              <div className="font-display font-black text-7xl sm:text-8xl leading-none text-primary">
                404
              </div>
              <h1 className="font-display font-black text-2xl sm:text-3xl uppercase tracking-tight">
                PAGE NOT FOUND
              </h1>
              <p className="font-body text-base text-text/85">
                That ledger page moved or no longer exists.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/app/overview">
                  <Button variant="primary">Back to Overview</Button>
                </Link>
                <Link to="/">
                  <Button variant="ghost" className="border-[3px] shadow-hard bg-surface">
                    Back to Landing
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}

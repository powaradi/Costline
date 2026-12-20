import { zodResolver } from '@hookform/resolvers/zod';
import { BarChart3, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Input, useToast } from '../components/ui';
import { useTheme } from '../hooks/use-theme';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const ICON_PROPS = {
  className: 'h-5 w-5',
  strokeWidth: 2,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': true,
};

export function LoginPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (_values) => {
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 250));
    setSubmitting(false);
    addToast({ title: 'Signed in', message: 'Loaded Acme Cloud mock workspace.', tone: 'success' });
    navigate('/app/overview');
  };

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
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
          <Link to="/register">
            <Button
              variant="ghost"
              className="border-[3px] shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px]"
            >
              Register
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[1035px] grid grid-cols-1 lg:grid-cols-12 items-start">
          {/* Left Poster Block */}
          <section className="lg:col-span-6 bg-primary text-on-primary border-[3px] border-border p-8 flex flex-col gap-6">
            <p className="font-display font-black uppercase text-base tracking-[-0.01em]">
              COSTLINE / WORKSPACE ACCESS
            </p>
            <h1 className="font-display font-black uppercase tracking-[-0.04em] leading-[1.01] text-5xl sm:text-[4.5rem]">
              THE LEDGER IS OPEN.
            </h1>
            <div className="bg-accent text-on-accent border-[2px] border-border px-3 py-2.5 font-mono text-sm font-medium uppercase">
              AWS / GCP / AZURE · INR
            </div>
          </section>

          {/* Right Account Form */}
          <section className="lg:col-span-6 bg-surface border-[3px] lg:border-l-0 border-border shadow-hard p-8 flex flex-col gap-4">
            <p className="font-mono text-xs font-medium uppercase text-primary">ACCOUNT / 01</p>
            <h2 className="font-display font-black uppercase tracking-[-0.03em] text-4xl">
              LOG IN
            </h2>
            <p className="font-body text-base text-text/85">Sign in to Acme Cloud.</p>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
              <Input
                label="Work Email"
                type="email"
                autoComplete="email"
                placeholder="asha@acme.in"
                required
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••••••"
                required
                error={errors.password?.message}
                {...register('password')}
              />
              <Button type="submit" variant="primary" loading={submitting} className="w-full mt-1">
                Log in
              </Button>
            </form>

            <div className="h-[2px] bg-border w-full my-1" />
            <p className="font-body text-base text-text">New to COSTLINE?</p>
            <Link to="/register" className="self-start">
              <Button variant="ghost">Register</Button>
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}

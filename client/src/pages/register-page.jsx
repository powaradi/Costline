import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, BarChart3, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { applyServerErrors } from '../api/client';
import { Button, Input, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useTheme } from '../hooks/use-theme';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Your name is required'),
  workspaceName: z.string().trim().min(1, 'Workspace name is required'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[a-zA-Z]/, 'Password must include a letter')
    .regex(/\d/, 'Password must include a number'),
});

const ICON_PROPS = {
  className: 'h-5 w-5',
  strokeWidth: 2,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': true,
};

export function RegisterPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const { user, isMockMode, register: registerAccount, isRegistering } = useAuth();
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', workspaceName: '', email: '', password: '' },
  });

  if (user && !isMockMode) {
    return <Navigate to="/app/overview" replace />;
  }

  const onSubmit = async (values) => {
    setFormError('');
    try {
      await registerAccount(values);
      addToast({
        title: 'Workspace created',
        message: `Initialized ${values.workspaceName} (INR).`,
        tone: 'success',
      });
      navigate('/app/overview', { replace: true });
    } catch (err) {
      const unmapped = applyServerErrors(err, setError, [
        'name',
        'workspaceName',
        'email',
        'password',
      ]);
      if (unmapped) {
        setFormError(unmapped);
      }
    }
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
          <Link to="/login">
            <Button
              variant="ghost"
              className="border-[3px] shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px]"
            >
              Log in
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-[1035px] grid grid-cols-1 lg:grid-cols-12 items-start">
          <section className="lg:col-span-6 bg-primary text-on-primary border-[3px] border-border p-8 flex flex-col gap-6">
            <p className="font-display font-black uppercase text-base tracking-[-0.01em]">
              COSTLINE / NEW WORKSPACE
            </p>
            <h1 className="font-display font-black uppercase tracking-[-0.04em] leading-[1.01] text-5xl sm:text-[4.25rem]">
              START YOUR CLOUD LEDGER.
            </h1>
            <div className="bg-accent text-on-accent border-[2px] border-border px-3 py-2.5 font-mono text-sm font-medium uppercase">
              ADMIN + INR WORKSPACE SETUP
            </div>
          </section>

          <section className="lg:col-span-6 bg-surface border-[3px] lg:border-l-0 border-border shadow-hard p-8 flex flex-col gap-4">
            <p className="font-mono text-xs font-medium uppercase text-primary">ACCOUNT / 02</p>
            <h2 className="font-display font-black uppercase tracking-[-0.03em] text-4xl">
              REGISTER
            </h2>
            <p className="font-body text-base text-text/85">
              Create your workspace and initial admin account.
            </p>

            {formError && (
              <div
                role="alert"
                aria-live="polite"
                className="bg-surface border-[3px] border-danger shadow-hard-sm p-3 flex items-start gap-2.5"
              >
                <AlertTriangle
                  className="h-5 w-5 text-danger shrink-0 mt-0.5"
                  strokeWidth={2}
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  aria-hidden="true"
                />
                <p className="font-mono text-xs font-semibold text-danger">{formError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3.5">
              <Input
                label="Full Name"
                autoComplete="name"
                placeholder="Asha Rao"
                required
                error={errors.name?.message}
                {...register('name')}
              />
              <Input
                label="Workspace Name"
                placeholder="Acme Cloud"
                required
                error={errors.workspaceName?.message}
                {...register('workspaceName')}
              />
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
                autoComplete="new-password"
                hint="Minimum 8 characters, at least one letter and one number."
                required
                error={errors.password?.message}
                {...register('password')}
              />
              <Button
                type="submit"
                variant="primary"
                loading={isSubmitting || isRegistering}
                className="w-full mt-1"
              >
                Create workspace
              </Button>
            </form>

            <div className="h-[2px] bg-border w-full my-1" />
            <p className="font-body text-base text-text">Already registered?</p>
            <Link to="/login" className="self-start">
              <Button variant="ghost">Log in</Button>
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}

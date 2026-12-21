import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { applyServerErrors } from '../../api/client';
import { Button, Input, Modal, useToast } from '../ui';
import { useAuth } from '../../features/auth/auth-context';
import {
  clientPasswordSchema,
  PASSWORD_RULES_HINT,
} from '../../features/auth/password-schema';

const changePasswordFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required')
      .max(128, 'Password cannot exceed 128 characters'),
    newPassword: clientPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'New password and confirmation do not match',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from your current password',
  });

const ICON_PROPS = {
  className: 'h-4 w-4',
  strokeWidth: 2,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': true,
};

function PasswordToggleButton({ visible, label, onToggle }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={visible ? `Hide ${label}` : `Show ${label}`}
      aria-pressed={visible}
      onClick={onToggle}
      className="border-[2px] shadow-hard-sm shrink-0 min-h-[44px]"
    >
      {visible ? <EyeOff {...ICON_PROPS} /> : <Eye {...ICON_PROPS} />}
      <span>{visible ? 'Hide' : 'Show'}</span>
    </Button>
  );
}

export function ChangePasswordModal({ open, onClose, mandatory = false }) {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const {
    changePassword, clearAuthSession, resetChangePasswordState, isChangingPassword,
    logout, isLoggingOut,
  } = useAuth();

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formError, setFormError] = useState('');
  const resetMutationRef = useRef(resetChangePasswordState);
  resetMutationRef.current = resetChangePasswordState;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const clearLocalForm = useCallback(() => {
    reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setFormError('');
    resetMutationRef.current?.();
  }, [reset]);

  useEffect(() => {
    if (!open) {
      clearLocalForm();
    }
  }, [open, clearLocalForm]);

  useEffect(() => {
    return () => {
      clearLocalForm();
    };
  }, [clearLocalForm]);

  const handleClose = () => {
    clearLocalForm();
    onClose?.();
  };

  const onSubmit = async ({ currentPassword, newPassword }) => {
    setFormError('');
    try {
      await changePassword({ currentPassword, newPassword });
      clearLocalForm();
      onClose?.();
      addToast({
        title: 'Password changed',
        message: 'Password changed. Please log in again.',
        tone: 'success',
      });
      navigate('/login', {
        replace: true,
        state: { message: 'Password changed. Please log in again.' },
      });
      clearAuthSession();
    } catch (err) {
      if (err?.code === 'INVALID_CURRENT_PASSWORD') {
        setError('currentPassword', {
          type: 'server',
          message: err.message || 'Current password is incorrect',
        });
        return;
      }

      const unmapped = applyServerErrors(err, setError, ['currentPassword', 'newPassword']);
      if (unmapped) {
        setFormError(unmapped);
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={mandatory ? undefined : handleClose}
      title="Change Password"
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={mandatory ? logout : handleClose}
            disabled={mandatory && (isSubmitting || isChangingPassword || isLoggingOut)}
          >
            {mandatory ? 'Sign out' : 'Cancel'}
          </Button>
          <Button
            type="submit"
            form="change-password-form"
            variant="primary"
            disabled={mandatory && isLoggingOut}
            loading={isSubmitting || isChangingPassword}
          >
            Change password
          </Button>
        </>
      }
    >
      <form
        id="change-password-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-4"
      >
        {mandatory && (
          <p className="font-body text-sm">
            Change your temporary password before accessing the workspace. Then sign in again.
          </p>
        )}
        <p className="font-body text-sm text-text/85 bg-surface-2 border-[2px] border-border p-3">
          {PASSWORD_RULES_HINT} Must differ from your current password.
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

        <div className="flex items-start gap-2">
          <Input
            label="Current Password"
            type={showCurrent ? 'text' : 'password'}
            required
            autoComplete="current-password"
            wrapperClassName="flex-1"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <div className="pt-[24px]">
            <PasswordToggleButton
              visible={showCurrent}
              label="current password"
              onToggle={() => setShowCurrent((prev) => !prev)}
            />
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Input
            label="New Password"
            type={showNew ? 'text' : 'password'}
            required
            autoComplete="new-password"
            wrapperClassName="flex-1"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <div className="pt-[24px]">
            <PasswordToggleButton
              visible={showNew}
              label="new password"
              onToggle={() => setShowNew((prev) => !prev)}
            />
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Input
            label="Confirm New Password"
            type={showConfirm ? 'text' : 'password'}
            required
            autoComplete="new-password"
            wrapperClassName="flex-1"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <div className="pt-[24px]">
            <PasswordToggleButton
              visible={showConfirm}
              label="confirm new password"
              onToggle={() => setShowConfirm((prev) => !prev)}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

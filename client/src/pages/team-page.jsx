import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Eye, EyeOff, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createUser, deleteUser, fetchUsers } from '../api/workspace';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, ConfirmDialog, Input, Modal, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';

export function TeamPage() {
  const { user, isMockMode } = useAuth();
  const { workspace: mockWorkspace, users: mockUsers, setUsers: setMockUsers } = useMockStore();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [removeTarget, setRemoveTarget] = useState(null);
  const [tempCredentials, setTempCredentials] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const copyTimerRef = useRef(null);
  const resetMutationRef = useRef(null);

  const isAdmin = user?.role === 'admin';
  const workspaceName = isMockMode
    ? mockWorkspace.name
    : (typeof user?.workspace === 'object' && user.workspace?.name) || 'Workspace';

  const usersQuery = useQuery({
    queryKey: ['users', 'list'],
    queryFn: () => fetchUsers({ page: 1, limit: 100 }),
    enabled: !isMockMode && isAdmin,
  });

  const createMemberMutation = useMutation({
    mutationFn: (payload) => createUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });
  resetMutationRef.current = createMemberMutation.reset;

  const deleteMemberMutation = useMutation({
    mutationFn: (id) => deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const closeTempPasswordModal = useCallback(() => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setTempCredentials(null);
    setShowPassword(false);
    setCopied(false);
    setCopyError('');
    resetMutationRef.current?.();
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      setTempCredentials(null);
      setShowPassword(false);
      setCopied(false);
      setCopyError('');
      resetMutationRef.current?.();
    };
  }, []);

  if (!isAdmin) {
    return (
      <PageStateFrame
        eyebrow="08 / CLOUD FINANCE"
        title="TEAM ACCESS"
        subtitle="Manage workspace members and their permissions."
      >
        <Card title="ADMIN ONLY" headerVariant="accent">
          <p className="font-body text-base">
            Only workspace admins can add or remove members.
          </p>
        </Card>
      </PageStateFrame>
    );
  }

  const members = isMockMode ? mockUsers : (usersQuery.data?.items ?? []);

  const openInvite = () => {
    setName('');
    setEmail('');
    setPassword('');
    setFormErrors({});
    setModalOpen(true);
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const nextErrors = {};

    if (!trimmedName) nextErrors.name = 'Name is required';
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErrors.email = 'Valid email is required';
    }
    if (password && (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password))) {
      nextErrors.password = 'Password must be >= 8 chars with at least one letter and one number';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    if (isMockMode) {
      if (mockUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        addToast({
          title: '409 Conflict',
          message: `${normalizedEmail} is already a workspace member.`,
          tone: 'danger',
        });
        return;
      }
      setMockUsers((prev) => [
        ...prev,
        {
          id: `usr-${Date.now()}`,
          name: trimmedName,
          email: normalizedEmail,
          role: 'member',
          createdAt: '2026-12-20',
        },
      ]);
      setModalOpen(false);
      if (password) {
        addToast({
          title: 'Member added',
          message: `${trimmedName} added as workspace member.`,
          tone: 'success',
        });
      } else {
        setShowPassword(false);
        setCopied(false);
        setCopyError('');
        setTempCredentials({
          name: trimmedName,
          email: normalizedEmail,
          temporaryPassword: 'TempPass2026',
        });
      }
      return;
    }

    try {
      const payload = {
        name: trimmedName,
        email: normalizedEmail,
        ...(password ? { password } : {}),
      };
      const result = await createMemberMutation.mutateAsync(payload);
      setModalOpen(false);
      if (result?.temporaryPassword) {
        setShowPassword(false);
        setCopied(false);
        setCopyError('');
        setTempCredentials({
          name: result?.user?.name || trimmedName,
          email: result?.user?.email || normalizedEmail,
          temporaryPassword: result.temporaryPassword,
        });
      } else {
        createMemberMutation.reset();
        addToast({
          title: 'Member added',
          message: `${trimmedName} added as workspace member.`,
          tone: 'success',
        });
      }
    } catch (err) {
      if (err?.status === 422 && Array.isArray(err.details)) {
        const mapped = {};
        let unmappedMessage = '';
        for (const issue of err.details) {
          if (issue.path && ['name', 'email', 'password'].includes(issue.path)) {
            mapped[issue.path] = issue.message;
          } else if (!unmappedMessage && issue.message) {
            unmappedMessage = issue.message;
          }
        }
        setFormErrors(mapped);
        if (Object.keys(mapped).length === 0) {
          addToast({
            title: 'Invite failed',
            message: unmappedMessage || err?.message || 'Unable to create member.',
            tone: 'danger',
          });
        }
      } else if (err?.status === 409) {
        setFormErrors({ email: err.message || 'Email is already registered' });
      } else {
        addToast({
          title: 'Invite failed',
          message: err?.message || 'Unable to create member.',
          tone: 'danger',
        });
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!removeTarget) return;

    if (isMockMode) {
      setMockUsers((prev) => prev.filter((u) => u.id !== removeTarget.id));
      setRemoveTarget(null);
      addToast({ title: 'Removed', message: 'Member removed from workspace.', tone: 'success' });
      return;
    }

    try {
      await deleteMemberMutation.mutateAsync(removeTarget.id);
      setRemoveTarget(null);
      addToast({ title: 'Removed', message: 'Member removed from workspace.', tone: 'success' });
    } catch (err) {
      setRemoveTarget(null);
      addToast({
        title: 'Remove failed',
        message: err?.message || 'Unable to remove member.',
        tone: 'danger',
      });
    }
  };

  const handleCopyTempPassword = async () => {
    if (!tempCredentials?.temporaryPassword) return;
    setCopyError('');
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(tempCredentials.temporaryPassword);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 3000);
    } catch {
      setCopied(false);
      setCopyError('Unable to copy automatically. Click Show and copy it manually.');
    }
  };

  const isLoadingPage = !isMockMode && usersQuery.isLoading;
  const isErrorPage = !isMockMode && usersQuery.isError;

  return (
    <>
      <PageStateFrame
        eyebrow="08 / CLOUD FINANCE"
      title="TEAM ACCESS"
      subtitle="Manage workspace members and their permissions."
      isLoading={isLoadingPage}
      isError={isErrorPage}
      errorMessage={usersQuery.error?.message}
      onRetry={() => usersQuery.refetch()}
      isEmpty={!isLoadingPage && !isErrorPage && members.length === 0}
      action={
        <Button variant="primary" onClick={openInvite}>
          <Plus
            className="h-4 w-4"
            strokeWidth={2}
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          />
          <span>Invite</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        <Card
          title="MEMBERS"
          headerVariant="primary"
          headerMeta={`${String(members.length).padStart(2, '0')} ACTIVE`}
          noPadding
        >
          <div className="divide-y divide-border/25">
            {members.map((member, idx) => (
              <div
                key={member.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  idx % 2 === 1 ? 'bg-surface-2' : 'bg-surface'
                }`}
              >
                <div>
                  <div className="font-display font-bold text-base text-text">{member.name}</div>
                  <div className="font-mono text-xs text-text/75">{member.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-text/60 hidden md:inline">
                    Joined {String(member.createdAt || '').slice(0, 10)}
                  </span>
                  <Badge value={member.role} label={member.role.toUpperCase()} />
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={member.id === user.id}
                    aria-label={`Remove ${member.name}`}
                    onClick={() => setRemoveTarget(member)}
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
              </div>
            ))}
          </div>
        </Card>

        <Card title="ROLE PERMISSIONS" headerVariant="accent">
          <div className="flex flex-col gap-4">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-text">
                ADMIN
              </div>
              <p className="font-body text-sm text-text/85 mt-0.5">
                Manage billing data, budgets, members, spike rules, and workspace settings.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-text">
                MEMBER
              </div>
              <p className="font-body text-sm text-text/85 mt-0.5">
                Record costs, view reports, inspect alerts, and work on savings ideas.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </PageStateFrame>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Invite Workspace Member"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="add-member-form"
              loading={createMemberMutation.isPending}
            >
              Create member
            </Button>
          </>
        }
      >
        <form id="add-member-form" onSubmit={handleAddMember} noValidate className="flex flex-col gap-4">
          <Input
            label="Name"
            required
            value={name}
            error={formErrors.name}
            onChange={(e) => {
              setName(e.target.value);
              setFormErrors((p) => ({ ...p, name: '' }));
            }}
          />
          <Input
            label="Email"
            type="email"
            required
            value={email}
            error={formErrors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFormErrors((p) => ({ ...p, email: '' }));
            }}
          />
          <Input
            label="Temporary Password (optional)"
            type="password"
            hint="Leave blank to generate a random temporary password automatically."
            value={password}
            error={formErrors.password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFormErrors((p) => ({ ...p, password: '' }));
            }}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(tempCredentials)}
        onClose={closeTempPasswordModal}
        title="Temporary Password"
        footer={
          <Button variant="primary" onClick={closeTempPasswordModal}>
            Done
          </Button>
        }
      >
        {tempCredentials && (
          <div className="flex flex-col gap-4">
            <div className="border-[2px] border-border bg-surface-2 p-3 flex flex-col gap-1">
              <div className="font-display font-black text-base text-text">
                {tempCredentials.name}
              </div>
              <div className="font-mono text-xs text-text/80">{tempCredentials.email}</div>
            </div>

            <div className="border-[2px] border-border bg-accent/20 p-3 flex items-start gap-2.5">
              <ShieldAlert
                className="h-5 w-5 text-text shrink-0 mt-0.5"
                strokeWidth={2}
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
              />
              <p className="font-body text-sm text-text">
                Share this temporary password with the member securely. It will not be shown again
                after you close this dialog.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-2">
              <Input
                label="Temporary Password"
                type={showPassword ? 'text' : 'password'}
                readOnly
                value={tempCredentials.temporaryPassword}
                wrapperClassName="flex-1"
                className="mono-num select-all"
              />
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  className="border-[2px] shadow-hard-sm"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? (
                    <>
                      <EyeOff
                        className="h-4 w-4"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye
                        className="h-4 w-4"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                      <span>Show</span>
                    </>
                  )}
                </Button>
                <Button type="button" variant="secondary" onClick={handleCopyTempPassword}>
                  {copied ? (
                    <>
                      <Check
                        className="h-4 w-4"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy
                        className="h-4 w-4"
                        strokeWidth={2}
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        aria-hidden="true"
                      />
                      <span>Copy</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div role="status" aria-live="polite" className="min-h-[1.25rem] font-mono text-xs">
              {copied && <span className="text-success font-semibold">Copied</span>}
              {!copied && copyError && <span className="text-danger">{copyError}</span>}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove Member"
        message={`Remove ${removeTarget?.name} (${removeTarget?.email}) from ${workspaceName}?`}
        confirmLabel="Remove"
        loading={deleteMemberMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

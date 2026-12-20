import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageStateFrame } from '../components/layout/page-state-frame';
import { Badge, Button, Card, ConfirmDialog, Input, Modal, useToast } from '../components/ui';
import { useAuth } from '../features/auth/auth-context';
import { useMockStore } from '../mocks/mock-data';

export function TeamPage() {
  const { user } = useAuth();
  const { workspace, users, setUsers } = useMockStore();
  const { addToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);

  if (user?.role !== 'admin') {
    return (
      <PageStateFrame
        eyebrow="08 / CLOUD FINANCE"
        title="TEAM ACCESS"
        subtitle="Manage workspace members and their permissions."
      >
        <Card title="ADMIN ONLY" headerVariant="accent">
          <p className="font-body text-base">
            Only workspace admins can add or remove members. Switch back to Admin in the top-right
            user menu to test Team management.
          </p>
        </Card>
      </PageStateFrame>
    );
  }

  const handleAddMember = (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!name.trim() || !normalizedEmail) return;
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      addToast({
        title: '409 Conflict',
        message: `${normalizedEmail} is already a workspace member.`,
        tone: 'danger',
      });
      return;
    }
    setUsers((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        name: name.trim(),
        email: normalizedEmail,
        role: 'member',
        createdAt: '2026-12-20',
      },
    ]);
    setName('');
    setEmail('');
    setModalOpen(false);
    addToast({
      title: 'Member added',
      message: 'Temporary password generated: TempPass2026',
      tone: 'success',
    });
  };

  return (
    <PageStateFrame
      eyebrow="08 / CLOUD FINANCE"
      title="TEAM ACCESS"
      subtitle="Manage workspace members and their permissions."
      action={
        <Button variant="primary" onClick={() => setModalOpen(true)}>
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
          headerMeta={`${String(users.length).padStart(2, '0')} ACTIVE`}
          noPadding
        >
          <div className="divide-y divide-border/25">
            {users.map((member, idx) => (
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
                    Joined {member.createdAt}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Invite Workspace Member"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="add-member-form">
              Create member
            </Button>
          </>
        }
      >
        <form id="add-member-form" onSubmit={handleAddMember} className="flex flex-col gap-4">
          <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove Member"
        message={`Remove ${removeTarget?.name} (${removeTarget?.email}) from ${workspace.name}?`}
        confirmLabel="Remove"
        onConfirm={() => {
          setUsers((prev) => prev.filter((u) => u.id !== removeTarget.id));
          setRemoveTarget(null);
          addToast({ title: 'Removed', message: 'Member removed from workspace.', tone: 'success' });
        }}
      />
    </PageStateFrame>
  );
}

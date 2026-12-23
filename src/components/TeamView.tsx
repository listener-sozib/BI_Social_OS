import React, { useState } from 'react';
import { Check, Minus, Trash2, UserPlus } from 'lucide-react';
import { TeamMember, UserRole } from '../types';
import { SafeImg, SheetModal } from './AppleMotion';

interface TeamViewProps {
  members: TeamMember[];
  onInviteMember: (member: Omit<TeamMember, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateMember: (member: TeamMember, patch: Partial<TeamMember>) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onClearWorkspace?: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const ALL_PERMISSIONS: { id: string; label: string }[] = [
  { id: 'publish', label: 'Publish' },
  { id: 'reply', label: 'Auto-Reply' },
  { id: 'studio', label: 'Studio' },
  { id: 'surveys', label: 'Surveys' },
  { id: 'connectors', label: 'Connectors' },
  { id: 'users', label: 'Users' },
];

const ROLE_DEFAULTS: Record<UserRole, string[]> = {
  owner: ['publish', 'reply', 'studio', 'surveys', 'connectors', 'users'],
  admin: ['publish', 'reply', 'studio', 'surveys', 'connectors', 'users'],
  editor: ['publish', 'reply', 'studio', 'surveys'],
  creator: ['studio'],
  analyst: ['surveys'],
  viewer: [],
};

export function TeamView({
  members,
  onInviteMember,
  onUpdateMember,
  onDeleteMember,
  onClearWorkspace,
  onNotify,
}: TeamViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('editor');
  const [department, setDepartment] = useState('Brand Content');

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      onNotify('Enter member name and email address.', 'error');
      return;
    }
    await onInviteMember({
      name: name.trim().slice(0, 120),
      email: email.trim().slice(0, 200),
      role,
      department: department.trim().slice(0, 80),
      status: 'invited',
      permissions: ROLE_DEFAULTS[role],
      lastActive: 'Pending invite',
    });
    setName('');
    setEmail('');
    setModalOpen(false);
    onNotify(`Invited ${name.trim()} as ${role}`, 'success');
  };

  const handleRoleChange = async (member: TeamMember, nextRole: UserRole) => {
    await onUpdateMember(member, {
      role: nextRole,
      permissions: ROLE_DEFAULTS[nextRole],
    });
    onNotify(`Updated ${member.name}'s role to ${nextRole}`, 'success');
  };

  const handleToggleStatus = async (member: TeamMember) => {
    const next = member.status === 'suspended' ? 'active' : 'suspended';
    await onUpdateMember(member, { status: next });
    onNotify(`${member.name} is now ${next}`, 'neutral');
  };

  const activeCount = members.filter((m) => m.status === 'active').length;
  const invitedCount = members.filter((m) => m.status === 'invited').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            User management
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
            {members.length} total · {activeCount} active · {invitedCount} invited
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onClearWorkspace && (
            <button
              onClick={() => setClearModalOpen(true)}
              className="min-h-[42px] px-4 rounded-full bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-sm font-medium text-[#6E6E73] hover:text-red-600 transition-colors"
            >
              Clear workspace data
            </button>
          )}
          <button
            onClick={() => setModalOpen(true)}
            className="min-h-[42px] px-5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Invite member
          </button>
        </div>
      </div>

      {/* Members Table */}
      <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead>
              <tr className="text-xs text-[#6E6E73] dark:text-[#98989D] border-b border-black/[0.06] dark:border-white/[0.08]">
                <th className="text-left font-medium px-5 py-3">Member</th>
                <th className="text-left font-medium px-4 py-3">Department</th>
                <th className="text-left font-medium px-4 py-3">Role</th>
                <th className="text-left font-medium px-4 py-3">Status · Last active</th>
                <th className="text-right font-medium px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      No team members added yet
                    </p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-1">
                      Invite collaborators and assign publishing or approval permissions when ready.
                    </p>
                  </td>
                </tr>
              ) : members.map((m) => (
                <tr key={m.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      {m.avatarUrl ? (
                        <SafeImg src={m.avatarUrl} alt={m.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-black/[0.07] dark:bg-white/[0.1] flex items-center justify-center text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] shrink-0">
                          {m.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{m.name}</p>
                        <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">{m.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#6E6E73] dark:text-[#98989D]">
                    {m.department || 'General'}
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={m.role}
                      disabled={m.role === 'owner'}
                      onChange={(e) => handleRoleChange(m, e.target.value as UserRole)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.07] text-xs font-medium capitalize text-[#1D1D1F] dark:text-[#F5F5F7] disabled:opacity-70"
                    >
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="creator">Creator</option>
                      <option value="analyst">Analyst</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#6E6E73] dark:text-[#98989D] capitalize">
                    {m.status} · {m.lastActive || '—'}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {m.role !== 'owner' && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleToggleStatus(m)}
                          className="min-h-[32px] px-3 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium hover:opacity-80"
                        >
                          {m.status === 'suspended' ? 'Restore' : 'Suspend'}
                        </button>
                        <button
                          onClick={() => onDeleteMember(m.id)}
                          aria-label="Remove member"
                          className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[#6E6E73] hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Matrix */}
      <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 overflow-x-auto">
        <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
          Role permissions matrix
        </h3>
        <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mb-4">
          Default capabilities enforced across workspace roles
        </p>
        <table className="w-full text-xs min-w-[540px]">
          <thead>
            <tr className="text-[#6E6E73] border-b border-black/[0.06] dark:border-white/[0.08]">
              <th className="text-left font-medium py-2.5 pr-4">Role</th>
              {ALL_PERMISSIONS.map((perm) => (
                <th key={perm.id} className="text-center font-medium py-2.5 px-2">{perm.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {(['owner', 'admin', 'editor', 'creator', 'analyst', 'viewer'] as UserRole[]).map((r) => (
              <tr key={r}>
                <td className="py-2.5 pr-4 font-medium capitalize text-[#1D1D1F] dark:text-[#F5F5F7]">{r}</td>
                {ALL_PERMISSIONS.map((perm) => {
                  const allowed = ROLE_DEFAULTS[r].includes(perm.id);
                  return (
                    <td key={perm.id} className="text-center py-2.5 px-2">
                      {allowed ? (
                        <Check className="w-4 h-4 text-[#0071E3] mx-auto" />
                      ) : (
                        <Minus className="w-3.5 h-3.5 text-black/20 dark:text-white/20 mx-auto" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Invite team member"
        subtitle="Assign a workspace role and publishing permissions"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Full name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@company.com"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm capitalize"
              >
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="creator">Creator</option>
                <option value="analyst">Analyst</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Department</label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium"
          >
            Send invite
          </button>
        </form>
      </SheetModal>

      {onClearWorkspace && (
        <SheetModal
          open={clearModalOpen}
          onClose={() => !clearing && setClearModalOpen(false)}
          title="Clear workspace data"
          subtitle="Permanently remove all records across channels, content, style profiles, surveys, inbox, connectors, and team members."
        >
          <div className="space-y-4">
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
              This leaves your workspace cleanly empty so you can configure everything fresh for production. Built-in Studio templates remain available to import anytime.
            </p>
            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={clearing}
                onClick={() => setClearModalOpen(false)}
                className="flex-1 min-h-[44px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={async () => {
                  setClearing(true);
                  try {
                    await onClearWorkspace();
                    setClearModalOpen(false);
                  } finally {
                    setClearing(false);
                  }
                }}
                className="flex-1 min-h-[44px] rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors disabled:opacity-60"
              >
                {clearing ? 'Clearing...' : 'Clear all data'}
              </button>
            </div>
          </div>
        </SheetModal>
      )}
    </div>
  );
}

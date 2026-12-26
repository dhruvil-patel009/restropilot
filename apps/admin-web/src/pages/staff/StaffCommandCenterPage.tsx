import * as React from 'react';
import {
  CheckCircle2,
  Edit3,
  MailPlus,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { ROLE_LABELS, useAuth, usePermissions } from '@restropilot/auth';
import { getPermissionsForRole, hasPermission } from '@restropilot/permissions';
import {
  STAFF_AVAILABILITY_STATUSES,
  STAFF_DEPARTMENTS,
  STAFF_EMPLOYMENT_STATUSES,
  type StaffAvailabilityStatus,
  type StaffDepartment,
  type StaffEmploymentStatus,
  type StaffInvitationRecord,
  type StaffProfileRecord,
} from '@restropilot/types';
import { formatOrderAgeLabel } from '@restropilot/utils';
import {
  ALLOWED_STAFF_INVITABLE_ROLES,
  managerAnnouncementSchema,
  staffInvitationSchema,
  staffProfileFormSchema,
} from '@restropilot/validation';
import {
  BentoCard,
  BentoGrid,
  Button,
  ConfirmDialog,
  DataTable,
  EmploymentStatusBadge,
  EmptyState,
  ErrorState,
  Input,
  OrbitTabs,
  ResponsiveModal,
  SearchInput,
  SegmentedControl,
  SelectControl,
  SideDrawer,
  SkeletonLoader,
  StaffAvailabilityBadge,
  StaffDepartmentBadge,
  StaffProfileCard,
  StatCard,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { StaffStudioHeader } from '../../components/staff/StaffStudioHeader';
import { useStaffCommandBundle, useStaffMutations } from '../../hooks/useStaffData';

type DirectorySubView = 'DIRECTORY' | 'INVITATIONS' | 'ROLES';
type DisplayMode = 'GRID' | 'TABLE';

export function StaffCommandCenterPage() {
  const { user } = useAuth();
  const permissions = usePermissions();
  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const mutations = useStaffMutations();

  const canInvite = hasPermission(permissions, 'staff.invite');
  const canUpdateStaff = hasPermission(permissions, 'staff.manage');
  const canManageRoles = hasPermission(permissions, 'staff.roles.manage');
  const canSelfAvailability = hasPermission(permissions, 'staff.self.availability');
  const canManageAssignments = hasPermission(permissions, 'staff.assign');

  const [subView, setSubView] = React.useState<DirectorySubView>('DIRECTORY');
  const [displayMode, setDisplayMode] = React.useState<DisplayMode>('GRID');
  const [search, setSearch] = React.useState('');
  const [departmentFilter, setDepartmentFilter] = React.useState<string>('ALL');
  const [roleFilter, setRoleFilter] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<'ACTIVE' | 'ALL'>('ACTIVE');

  const [selectedProfile, setSelectedProfile] = React.useState<StaffProfileRecord | null>(null);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [editProfileTarget, setEditProfileTarget] = React.useState<StaffProfileRecord | null>(null);
  const [roleTarget, setRoleTarget] = React.useState<StaffProfileRecord | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<StaffInvitationRecord | null>(null);
  const [announcementOpen, setAnnouncementOpen] = React.useState(false);

  const [inviteForm, setInviteForm] = React.useState({
    email: '',
    recipientName: '',
    intendedRole: 'WAITER' as (typeof ALLOWED_STAFF_INVITABLE_ROLES)[number],
    department: 'SERVICE' as StaffDepartment,
    jobTitle: '',
    employeeCodeDraft: '',
    phone: '',
    invitationNotes: '',
  });

  const [profileForm, setProfileForm] = React.useState({
    displayName: '',
    employeeCode: '',
    phone: '',
    department: 'SERVICE' as StaffDepartment,
    jobTitle: '',
    joiningDate: '',
    employmentStatus: 'ACTIVE' as StaffEmploymentStatus,
    defaultStationId: '',
    defaultSectionId: '',
    preferredLanguage: 'en' as 'en' | 'hi' | 'gu',
  });

  const [nextRole, setNextRole] =
    React.useState<(typeof ALLOWED_STAFF_INVITABLE_ROLES)[number]>('WAITER');

  const [announcementForm, setAnnouncementForm] = React.useState({
    title: '',
    body: '',
    targetGroup: 'ALL' as 'ALL' | 'WAITER' | 'KITCHEN_STAFF' | 'CASHIER',
  });

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Staff Command Center"
        description={error instanceof Error ? error.message : 'Verify your permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const activeMembers = data.profiles.filter(
    (p) => p.isMembershipActive && p.employmentStatus === 'ACTIVE'
  );
  const onDutyIds = new Set(
    data.attendance
      .filter((a) => a.checkOutAt === null && (a.status === 'CHECKED_IN' || a.status === 'ON_BREAK'))
      .map((a) => a.userId)
  );
  const availableWaiters = activeMembers.filter(
    (p) => p.role === 'WAITER' && p.availabilityStatus === 'AVAILABLE'
  );
  const assignedTableIds = new Set(
    data.tableAssignments.filter((ta) => ta.isActive).map((ta) => ta.tableId)
  );
  const unassignedTablesCount = Math.max(0, data.tables.length - assignedTableIds.size);

  const todayYmd = new Date().toISOString().slice(0, 10);
  const activeShiftsToday = data.shiftAssignments.filter(
    (s) => s.shiftDate === todayYmd && s.status !== 'CANCELLED'
  );

  const q = search.trim().toLowerCase();
  const filteredProfiles = data.profiles.filter((p) => {
    if (statusFilter === 'ACTIVE' && (!p.isMembershipActive || p.employmentStatus !== 'ACTIVE')) {
      return false;
    }
    if (departmentFilter !== 'ALL' && p.department !== departmentFilter) return false;
    if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.employeeCode.toLowerCase().includes(q) ||
      (p.jobTitle ?? '').toLowerCase().includes(q) ||
      (p.email ?? '').toLowerCase().includes(q)
    );
  });

  const openEditProfile = (prof: StaffProfileRecord) => {
    setEditProfileTarget(prof);
    setProfileForm({
      displayName: prof.displayName,
      employeeCode: prof.employeeCode,
      phone: prof.phone ?? '',
      department: prof.department,
      jobTitle: prof.jobTitle ?? '',
      joiningDate: prof.joiningDate ?? '',
      employmentStatus: prof.employmentStatus,
      defaultStationId: prof.defaultStationId ?? '',
      defaultSectionId: prof.defaultSectionId ?? '',
      preferredLanguage: prof.preferredLanguage,
    });
  };

  const handleSubmitInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = staffInvitationSchema.parse(inviteForm);
      await mutations.inviteStaff.mutateAsync({
        email: parsed.email,
        recipientName: parsed.recipientName,
        intendedRole: parsed.intendedRole,
        department: parsed.department,
        jobTitle: parsed.jobTitle || undefined,
        employeeCodeDraft: parsed.employeeCodeDraft || undefined,
        phone: parsed.phone || undefined,
        invitationNotes: parsed.invitationNotes || undefined,
      });
      setInviteOpen(false);
      setInviteForm({
        email: '',
        recipientName: '',
        intendedRole: 'WAITER',
        department: 'SERVICE',
        jobTitle: '',
        employeeCodeDraft: '',
        phone: '',
        invitationNotes: '',
      });
      setToast({
        title: 'Staff invitation sent',
        desc: `Secure invite dispatched to ${parsed.email}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Invitation failed',
        desc: err instanceof Error ? err.message : 'Check invitation fields.',
        tone: 'error',
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProfileTarget) return;
    try {
      const parsed = staffProfileFormSchema.parse({
        ...profileForm,
        defaultStationId: profileForm.defaultStationId || null,
        defaultSectionId: profileForm.defaultSectionId || null,
      });
      await mutations.upsertProfile.mutateAsync({
        userId: editProfileTarget.userId,
        payload: {
          displayName: parsed.displayName,
          employeeCode: parsed.employeeCode,
          phone: parsed.phone,
          department: parsed.department,
          jobTitle: parsed.jobTitle,
          joiningDate: parsed.joiningDate || null,
          employmentStatus: parsed.employmentStatus,
          defaultStationId: parsed.defaultStationId ?? null,
          defaultSectionId: parsed.defaultSectionId ?? null,
          preferredLanguage: parsed.preferredLanguage,
        },
      });
      setEditProfileTarget(null);
      setSelectedProfile(null);
      setToast({
        title: 'Employee profile updated',
        desc: `${parsed.displayName} saved (${parsed.employeeCode}).`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Check profile fields.',
        tone: 'error',
      });
    }
  };

  const handleChangeAvailability = async (
    targetUserId: string,
    status: StaffAvailabilityStatus
  ) => {
    try {
      await mutations.updateAvailability.mutateAsync({ targetUserId, status });
      setToast({
        title: 'Availability updated',
        desc: `Duty availability set to ${status.replace('_', ' ')}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Unable to update availability',
        desc: err instanceof Error ? err.message : 'Permission check failed.',
        tone: 'error',
      });
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTarget) return;
    try {
      await mutations.updateRole.mutateAsync({
        userId: roleTarget.userId,
        role: nextRole,
      });
      setRoleTarget(null);
      setSelectedProfile(null);
      setToast({
        title: 'Role updated',
        desc: `${roleTarget.displayName} is now assigned ${ROLE_LABELS[nextRole]}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Role update blocked',
        desc: err instanceof Error ? err.message : 'Verify role permissions.',
        tone: 'error',
      });
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetRoles =
        announcementForm.targetGroup === 'ALL'
          ? null
          : [announcementForm.targetGroup];
      const parsed = managerAnnouncementSchema.parse({
        title: announcementForm.title,
        body: announcementForm.body,
        targetRoles,
      });
      await mutations.sendAnnouncement.mutateAsync({
        title: parsed.title,
        body: parsed.body,
        targetRoles: parsed.targetRoles,
      });
      setAnnouncementOpen(false);
      setAnnouncementForm({ title: '', body: '', targetGroup: 'ALL' });
      setToast({
        title: 'Broadcast delivered',
        desc: 'Staff announcement sent via realtime notifications.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Announcement failed',
        desc: err instanceof Error ? err.message : 'Verify inputs.',
        tone: 'error',
      });
    }
  };

  const tableCountByUser = new Map<string, number>();
  for (const ta of data.tableAssignments) {
    if (ta.isActive) {
      tableCountByUser.set(ta.userId, (tableCountByUser.get(ta.userId) ?? 0) + 1);
    }
  }

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Staff & Waiter Command Center"
        description="Manage invitations, employee profiles, RBAC permissions, availability, and live team readiness."
        realtimeState={realtimeState}
        unassignedTablesCount={unassignedTablesCount}
        pendingRequestsCount={data.pendingServiceRequestsCount}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canInvite ? (
              <Button size="sm" variant="glow" onClick={() => setInviteOpen(true)}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Invite Staff</span>
              </Button>
            ) : null}
            {canManageAssignments ? (
              <Button size="sm" variant="outline" onClick={() => setAnnouncementOpen(true)}>
                <Megaphone className="h-4 w-4" aria-hidden="true" />
                <span>Broadcast Alert</span>
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Bento KPI Overview */}
      <BentoGrid columns={4}>
        <StatCard
          title="Active Staff"
          value={String(activeMembers.length)}
          hint={`${data.invitations.filter((i) => i.status === 'PENDING').length} pending invite(s)`}
          icon={<Users className="h-5 w-5" />}
          accent="primary"
        />
        <StatCard
          title="On Duty Right Now"
          value={String(onDutyIds.size)}
          hint="Verified server attendance check-in"
          delta={onDutyIds.size > 0 ? 'Live Attendance' : 'No active punch-ins'}
          deltaTone={onDutyIds.size > 0 ? 'positive' : 'neutral'}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="available"
        />
        <StatCard
          title="Available Waiters"
          value={String(availableWaiters.length)}
          hint={`${activeShiftsToday.length} shift assignment(s) today`}
          icon={<UserCheck className="h-5 w-5" />}
          accent="info"
        />
        <StatCard
          title="Ready Pass & Requests"
          value={`${data.readyDeliveryItems.length} / ${data.pendingServiceRequestsCount}`}
          hint={`${unassignedTablesCount} unassigned table(s)`}
          deltaTone={data.pendingServiceRequestsCount > 0 ? 'warning' : 'neutral'}
          delta="Ready Dishes / Guest Alerts"
          icon={<Megaphone className="h-5 w-5" />}
          accent="ember"
        />
      </BentoGrid>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <OrbitTabs
          ariaLabel="Staff workspace sections"
          activeId={subView}
          onSelect={(id) => setSubView(id as DirectorySubView)}
          tabs={[
            { id: 'DIRECTORY', label: 'Team Directory', badge: filteredProfiles.length },
            {
              id: 'INVITATIONS',
              label: 'Invitations & Onboarding',
              badge: data.invitations.filter((i) => i.status === 'PENDING').length,
            },
            { id: 'ROLES', label: 'RBAC & Role Scopes' },
          ]}
        />

        {subView === 'DIRECTORY' ? (
          <SegmentedControl
            ariaLabel="Directory view mode"
            value={displayMode}
            onChange={(val) => setDisplayMode(val as DisplayMode)}
            options={[
              { value: 'GRID', label: 'Cards' },
              { value: 'TABLE', label: 'Table' },
            ]}
          />
        ) : null}
      </div>

      {subView === 'DIRECTORY' ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, EMP code, title…"
            />
            <SelectControl
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'All Departments' },
                ...STAFF_DEPARTMENTS.map((d) => ({ value: d, label: d })),
              ]}
            />
            <SelectControl
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'All Roles' },
                ...ALLOWED_STAFF_INVITABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] })),
              ]}
            />
            <SelectControl
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ACTIVE' | 'ALL')}
              options={[
                { value: 'ACTIVE', label: 'Active Staff Only' },
                { value: 'ALL', label: 'Include Inactive / Leave' },
              ]}
            />
          </div>

          {filteredProfiles.length === 0 ? (
            <EmptyState
              title="No matching team members"
              description="Try clearing search filters or invite a new team member to this restaurant."
              icon={<Users className="h-7 w-7" />}
              action={
                canInvite ? (
                  <Button size="sm" onClick={() => setInviteOpen(true)}>
                    Invite Team Member
                  </Button>
                ) : undefined
              }
            />
          ) : displayMode === 'GRID' ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProfiles.map((prof) => {
                const shiftToday = activeShiftsToday.find((s) => s.userId === prof.userId);
                return (
                  <StaffProfileCard
                    key={prof.id}
                    profile={prof}
                    roleLabel={ROLE_LABELS[prof.role] ?? prof.role}
                    assignedTablesCount={tableCountByUser.get(prof.userId) ?? 0}
                    currentShiftLabel={
                      shiftToday
                        ? `${shiftToday.shiftName ?? 'Shift'} (${shiftToday.startTime?.slice(0, 5) ?? ''}–${shiftToday.endTime?.slice(0, 5) ?? ''})`
                        : null
                    }
                    onSelect={(p) => setSelectedProfile(p)}
                    actions={
                      <div className="flex items-center gap-1.5">
                        {canUpdateStaff ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditProfile(prof)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedProfile(prof)}
                        >
                          Inspect
                        </Button>
                      </div>
                    }
                  />
                );
              })}
            </div>
          ) : (
            <DataTable
              rows={filteredProfiles}
              rowKey={(r) => r.id}
              columns={[
                {
                  key: 'staff',
                  header: 'Employee',
                  render: (r) => (
                    <button
                      type="button"
                      onClick={() => setSelectedProfile(r)}
                      className="text-left font-semibold text-foreground hover:text-primary"
                    >
                      <div>{r.displayName}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.employeeCode} · {r.email ?? 'Private'}
                      </div>
                    </button>
                  ),
                },
                {
                  key: 'role',
                  header: 'Role & Dept',
                  render: (r) => (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge label={ROLE_LABELS[r.role] ?? r.role} tone="info" dot={false} />
                      <StaffDepartmentBadge department={r.department} />
                    </div>
                  ),
                },
                {
                  key: 'availability',
                  header: 'Availability',
                  render: (r) => <StaffAvailabilityBadge status={r.availabilityStatus} />,
                },
                {
                  key: 'employment',
                  header: 'Status',
                  render: (r) => <EmploymentStatusBadge status={r.employmentStatus} />,
                },
                {
                  key: 'tables',
                  header: 'Tables',
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono font-semibold">
                      {tableCountByUser.get(r.userId) ?? 0}
                    </span>
                  ),
                },
              ]}
            />
          )}
        </div>
      ) : null}

      {subView === 'INVITATIONS' ? (
        <BentoCard
          title="Employee Invitations"
          description="Secure expiring invitation links via Supabase Auth. SUPER_ADMIN and CUSTOMER cannot be invited here."
          action={
            canInvite ? (
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                <MailPlus className="h-4 w-4" />
                <span>Send Invitation</span>
              </Button>
            ) : undefined
          }
        >
          {data.invitations.length === 0 ? (
            <EmptyState
              title="No invitations yet"
              description="Invite waiters, chefs, managers, cashiers, or inventory leads securely by email."
            />
          ) : (
            <DataTable
              rows={data.invitations}
              rowKey={(inv) => inv.id}
              columns={[
                {
                  key: 'recipient',
                  header: 'Employee',
                  render: (inv) => (
                    <div>
                      <p className="font-semibold text-foreground">{inv.recipientName}</p>
                      <p className="font-mono text-xs text-muted-foreground">{inv.email}</p>
                    </div>
                  ),
                },
                {
                  key: 'role',
                  header: 'Role & Dept',
                  render: (inv) => (
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge
                        label={ROLE_LABELS[inv.intendedRole] ?? inv.intendedRole}
                        tone="info"
                        dot={false}
                      />
                      <StaffDepartmentBadge department={inv.department} />
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (inv) => (
                    <div className="space-y-1">
                      <StatusBadge
                        label={inv.status}
                        tone={
                          inv.status === 'ACCEPTED'
                            ? 'success'
                            : inv.status === 'PENDING'
                              ? 'warning'
                              : 'neutral'
                        }
                        dot={false}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Delivery: {inv.deliveryStatus} ({inv.deliveryAttemptCount}x)
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'expires',
                  header: 'Updated',
                  render: (inv) => (
                    <span className="text-xs text-muted-foreground">
                      {formatOrderAgeLabel(inv.createdAt)} ago
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (inv) =>
                    inv.status === 'PENDING' && canInvite ? (
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={mutations.resendInvitation.isPending}
                          onClick={() =>
                            void mutations.resendInvitation
                              .mutateAsync(inv.id)
                              .then(() =>
                                setToast({
                                  title: 'Invitation resent',
                                  desc: `Dispatched fresh invite to ${inv.email}.`,
                                  tone: 'success',
                                })
                              )
                              .catch((err) =>
                                setToast({
                                  title: 'Resend failed',
                                  desc: err instanceof Error ? err.message : 'Try shortly.',
                                  tone: 'error',
                                })
                              )
                          }
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Resend</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setRevokeTarget(inv)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Revoke</span>
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    ),
                },
              ]}
            />
          )}
        </BentoCard>
      ) : null}

      {subView === 'ROLES' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ALLOWED_STAFF_INVITABLE_ROLES.map((roleKey) => {
            const perms = getPermissionsForRole(roleKey);
            const count = activeMembers.filter((p) => p.role === roleKey).length;
            const isFuturePrepared =
              roleKey === 'CASHIER' || roleKey === 'INVENTORY_MANAGER';
            return (
              <BentoCard
                key={roleKey}
                title={ROLE_LABELS[roleKey]}
                description={`${count} active member(s) in this workspace`}
                badge={
                  isFuturePrepared ? (
                    <StatusBadge label="Billing/Stock Prepared" tone="warning" dot={false} />
                  ) : (
                    <StatusBadge label="Active Module Role" tone="emerald" dot={false} />
                  )
                }
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {perms.map((perm) => (
                      <span
                        key={perm}
                        className="rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-foreground"
                      >
                        {perm}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Enforced server-side via <code className="font-mono">role_permissions</code> and
                    tenant RLS policies.
                  </p>
                </div>
              </BentoCard>
            );
          })}
        </div>
      ) : null}

      {/* Employee Details Side Drawer */}
      <SideDrawer
        open={Boolean(selectedProfile)}
        onClose={() => setSelectedProfile(null)}
        title={selectedProfile?.displayName ?? 'Employee Details'}
        description={
          selectedProfile
            ? `${selectedProfile.employeeCode} · ${ROLE_LABELS[selectedProfile.role]}`
            : undefined
        }
        badge={
          selectedProfile ? (
            <StaffAvailabilityBadge status={selectedProfile.availabilityStatus} />
          ) : undefined
        }
        footer={
          selectedProfile ? (
            <div className="flex flex-wrap justify-end gap-2">
              {canUpdateStaff ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEditProfile(selectedProfile)}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </Button>
              ) : null}
              {canManageRoles && selectedProfile.userId !== user?.id ? (
                <Button
                  size="sm"
                  onClick={() => {
                    const safeRole =
                      selectedProfile.role !== 'SUPER_ADMIN' &&
                      selectedProfile.role !== 'CUSTOMER'
                        ? selectedProfile.role
                        : 'WAITER';
                    setNextRole(safeRole);
                    setRoleTarget(selectedProfile);
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Change Role</span>
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {selectedProfile ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/25 p-3 text-xs">
              <div>
                <span className="text-muted-foreground">Department</span>
                <div className="mt-1">
                  <StaffDepartmentBadge department={selectedProfile.department} />
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Employment</span>
                <div className="mt-1">
                  <EmploymentStatusBadge status={selectedProfile.employmentStatus} />
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Email</span>
                <p className="mt-0.5 truncate font-mono font-medium">
                  {selectedProfile.email ?? 'Hidden'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Phone</span>
                <p className="mt-0.5 font-mono font-medium">
                  {selectedProfile.phone || 'Not recorded'}
                </p>
              </div>
            </div>

            {(canUpdateStaff ||
              (canSelfAvailability && selectedProfile.userId === user?.id)) && (
              <div className="space-y-2 rounded-xl border p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Operational Availability
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STAFF_AVAILABILITY_STATUSES.map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={
                        selectedProfile.availabilityStatus === st ? 'default' : 'outline'
                      }
                      disabled={mutations.updateAvailability.isPending}
                      onClick={() =>
                        void handleChangeAvailability(selectedProfile.userId, st)
                      }
                    >
                      {st.replace('_', ' ')}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Active Assigned Tables ({tableCountByUser.get(selectedProfile.userId) ?? 0})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.tableAssignments
                  .filter((ta) => ta.userId === selectedProfile.userId && ta.isActive)
                  .map((ta) => {
                    const tbl = data.tables.find((t) => t.id === ta.tableId);
                    return (
                      <StatusBadge
                        key={ta.id}
                        label={`${tbl?.displayName ?? ta.tableId.slice(0, 6)} (${ta.assignmentRole})`}
                        tone={ta.assignmentRole === 'PRIMARY' ? 'emerald' : 'info'}
                        dot={false}
                      />
                    );
                  })}
                {(tableCountByUser.get(selectedProfile.userId) ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">No active tables assigned.</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Recent Staff Activity
              </p>
              <div className="space-y-2">
                {data.activityLogs
                  .filter(
                    (a) =>
                      a.userId === selectedProfile.userId ||
                      a.actorUserId === selectedProfile.userId
                  )
                  .slice(0, 6)
                  .map((act) => (
                    <div
                      key={act.id}
                      className="rounded-lg border bg-card p-2.5 text-xs"
                    >
                      <p className="font-semibold text-foreground">{act.summary}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {act.activityType} · {formatOrderAgeLabel(act.createdAt)} ago
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ) : null}
      </SideDrawer>

      {/* Invite Staff Modal */}
      <ResponsiveModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Staff Member"
        description="Creates an expiring restaurant invitation via Supabase Auth. No plaintext passwords."
      >
        <form onSubmit={(e) => void handleSubmitInvite(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Full Name *</label>
              <Input
                required
                value={inviteForm.recipientName}
                onChange={(e) =>
                  setInviteForm((p) => ({ ...p, recipientName: e.target.value }))
                }
                placeholder="e.g. Rohan Mehta"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Work Email *</label>
              <Input
                required
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="rohan@restaurant.in"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectControl
              label="Restaurant Role *"
              value={inviteForm.intendedRole}
              onChange={(e) =>
                setInviteForm((p) => ({
                  ...p,
                  intendedRole: e.target
                    .value as (typeof ALLOWED_STAFF_INVITABLE_ROLES)[number],
                }))
              }
              options={ALLOWED_STAFF_INVITABLE_ROLES.map((r) => ({
                value: r,
                label: ROLE_LABELS[r],
              }))}
            />
            <SelectControl
              label="Department *"
              value={inviteForm.department}
              onChange={(e) =>
                setInviteForm((p) => ({
                  ...p,
                  department: e.target.value as StaffDepartment,
                }))
              }
              options={STAFF_DEPARTMENTS.map((d) => ({ value: d, label: d }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Draft Employee Code</label>
              <Input
                value={inviteForm.employeeCodeDraft}
                onChange={(e) =>
                  setInviteForm((p) => ({
                    ...p,
                    employeeCodeDraft: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="EMP-108 (optional)"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Contact Phone</label>
              <Input
                value={inviteForm.phone}
                onChange={(e) => setInviteForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98XXXXXXXX"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Job Title &amp; Onboarding Note</label>
            <Input
              value={inviteForm.jobTitle}
              onChange={(e) => setInviteForm((p) => ({ ...p, jobTitle: e.target.value }))}
              placeholder="e.g. Senior Captain / Tandoor Lead"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.inviteStaff.isPending}>
              Send Secure Invite
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Edit Staff Profile Modal */}
      <ResponsiveModal
        open={Boolean(editProfileTarget)}
        onClose={() => setEditProfileTarget(null)}
        title={`Edit Profile: ${editProfileTarget?.displayName ?? ''}`}
        description="Updates employment status, department, station/section defaults, and contact info."
      >
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Display Name *</label>
              <Input
                required
                value={profileForm.displayName}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, displayName: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Employee Code *</label>
              <Input
                required
                value={profileForm.employeeCode}
                onChange={(e) =>
                  setProfileForm((p) => ({
                    ...p,
                    employeeCode: e.target.value.toUpperCase(),
                  }))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectControl
              label="Department"
              value={profileForm.department}
              onChange={(e) =>
                setProfileForm((p) => ({
                  ...p,
                  department: e.target.value as StaffDepartment,
                }))
              }
              options={STAFF_DEPARTMENTS.map((d) => ({ value: d, label: d }))}
            />
            <SelectControl
              label="Employment Status"
              value={profileForm.employmentStatus}
              onChange={(e) =>
                setProfileForm((p) => ({
                  ...p,
                  employmentStatus: e.target.value as StaffEmploymentStatus,
                }))
              }
              options={STAFF_EMPLOYMENT_STATUSES.map((s) => ({ value: s, label: s }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Job Title</label>
              <Input
                value={profileForm.jobTitle}
                onChange={(e) => setProfileForm((p) => ({ ...p, jobTitle: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Phone</label>
              <Input
                value={profileForm.phone}
                onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectControl
              label="Default Kitchen Station"
              value={profileForm.defaultStationId}
              onChange={(e) =>
                setProfileForm((p) => ({ ...p, defaultStationId: e.target.value }))
              }
              options={[
                { value: '', label: 'None' },
                ...data.stations.map((st) => ({ value: st.id, label: st.name })),
              ]}
            />
            <SelectControl
              label="Default Dining Section"
              value={profileForm.defaultSectionId}
              onChange={(e) =>
                setProfileForm((p) => ({ ...p, defaultSectionId: e.target.value }))
              }
              options={[
                { value: '', label: 'None' },
                ...data.sections.map((sec) => ({ value: sec.id, label: sec.name })),
              ]}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditProfileTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.upsertProfile.isPending}>
              Save Profile
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Change Role Modal */}
      <ResponsiveModal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title={`Change Role: ${roleTarget?.displayName ?? ''}`}
        description="Server-validated role update within this restaurant only. Platform Super Admin cannot be granted here."
      >
        <form onSubmit={(e) => void handleSaveRole(e)} className="space-y-4">
          <SelectControl
            label="New Restaurant Role"
            value={nextRole}
            onChange={(e) =>
              setNextRole(
                e.target.value as (typeof ALLOWED_STAFF_INVITABLE_ROLES)[number]
              )
            }
            options={ALLOWED_STAFF_INVITABLE_ROLES.map((r) => ({
              value: r,
              label: ROLE_LABELS[r],
            }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRoleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.updateRole.isPending}>
              Apply Role
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Announcement Broadcast Modal */}
      <ResponsiveModal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        title="Broadcast Operational Announcement"
        description="Pushes an instant operational notice into active staff notification drawers."
      >
        <form onSubmit={(e) => void handleSendAnnouncement(e)} className="space-y-3">
          <div>
            <label className="text-xs font-semibold">Headline *</label>
            <Input
              required
              value={announcementForm.title}
              onChange={(e) =>
                setAnnouncementForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="e.g. VIP Group Seated on Patio — T08 & T09"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Message *</label>
            <textarea
              required
              rows={3}
              value={announcementForm.body}
              onChange={(e) =>
                setAnnouncementForm((p) => ({ ...p, body: e.target.value }))
              }
              placeholder="Coordinate water and starter service immediately."
              className="mt-1 w-full rounded-xl border border-input bg-card p-3 text-sm"
            />
          </div>
          <SelectControl
            label="Audience"
            value={announcementForm.targetGroup}
            onChange={(e) =>
              setAnnouncementForm((p) => ({
                ...p,
                targetGroup: e.target.value as typeof announcementForm.targetGroup,
              }))
            }
            options={[
              { value: 'ALL', label: 'All Restaurant Staff' },
              { value: 'WAITER', label: 'Waiters Only' },
              { value: 'KITCHEN_STAFF', label: 'Kitchen Staff Only' },
              { value: 'CASHIER', label: 'Cashiers Only' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAnnouncementOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.sendAnnouncement.isPending}>
              Send Broadcast
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        destructive
        title="Revoke Pending Invitation?"
        description={`Revoking ${revokeTarget?.email ?? ''} invalidates its join link immediately.`}
        confirmLabel="Revoke Invite"
        onConfirm={() => {
          if (!revokeTarget) return;
          void mutations.revokeInvitation
            .mutateAsync({
              invitationId: revokeTarget.id,
              reason: 'Revoked from Staff Command Center',
            })
            .then(() =>
              setToast({
                title: 'Invitation revoked',
                desc: `${revokeTarget.email} link deactivated.`,
                tone: 'info',
              })
            );
        }}
      />

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}

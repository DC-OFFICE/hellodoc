import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Building2, Check, CheckCircle2, Clock3, Eye, Power, X } from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TablePagination } from '@/components/ui/table-pagination';
import { api, ApiError } from '@/lib/api';

type Registration = {
  id: string;
  clinicName: string;
  ownerName: string;
  email: string;
  mobile: string;
  status: string;
  createdAt: string;
  tenant?: { id: string; status: string; provisioningStatus: string; schemaName: string } | null;
};

type ClinicRow = {
  id: string;
  clinicName: string;
  status: string;
  smsEnabled?: boolean;
  provisioningStatus: string;
  createdAt: string;
  registration?: { email: string; mobile: string; ownerName: string } | null;
};

type Totals = { total: number; pending: number; active: number; suspended: number; failed: number };

type Page<T> = { items: T[]; total: number; limit: number; offset: number };

function statusTone(status: string): 'pending' | 'active' | 'suspended' | 'failed' | 'rejected' | 'default' {
  const s = status.toLowerCase();
  if (s.includes('pending')) return 'pending';
  if (s.includes('active') || s.includes('approved')) return 'active';
  if (s.includes('suspend')) return 'suspended';
  if (s.includes('fail')) return 'failed';
  if (s.includes('reject')) return 'rejected';
  return 'default';
}

export function PlatformAdminPage() {
  const [actionError, setActionError] = useState<string | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [regTotal, setRegTotal] = useState(0);
  const [regTab, setRegTab] = useState<'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'>('PENDING_APPROVAL');
  const [regLimit, setRegLimit] = useState(10);
  const [regOffset, setRegOffset] = useState(0);

  const [clinics, setClinics] = useState<ClinicRow[]>([]);
  const [clinicTotal, setClinicTotal] = useState(0);
  const [clinicTab, setClinicTab] = useState<'ACTIVE' | 'PROVISIONING' | 'SUSPENDED'>('ACTIVE');
  const [clinicLimit, setClinicLimit] = useState(10);
  const [clinicOffset, setClinicOffset] = useState(0);
  const [totals, setTotals] = useState<Totals>({ total: 0, pending: 0, active: 0, suspended: 0, failed: 0 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [section, setSection] = useState<'registrations' | 'clinics'>('registrations');
  const [pendingAction, setPendingAction] = useState<{
    kind: 'approve' | 'reject' | 'suspend' | 'reactivate';
    targetId: string;
    clinicName: string;
  } | null>(null);

  const loadRegistrations = useCallback(async () => {
    const params = new URLSearchParams({
      status: regTab,
      limit: String(regLimit),
      offset: String(regOffset),
    });
    const data = await api<Page<Registration>>(`/platform/registrations?${params}`);
    if (data.items.length === 0 && regOffset > 0) {
      setRegOffset(Math.max(0, regOffset - regLimit));
      return;
    }
    setRegistrations(data.items);
    setRegTotal(data.total);
  }, [regTab, regOffset, regLimit]);

  const loadClinics = useCallback(async () => {
    const params = new URLSearchParams({
      status: clinicTab,
      limit: String(clinicLimit),
      offset: String(clinicOffset),
    });
    const data = await api<Page<ClinicRow> & { totals: Totals }>(`/platform/clinics?${params}`);
    if (data.items.length === 0 && clinicOffset > 0) {
      setClinicOffset(Math.max(0, clinicOffset - clinicLimit));
      return;
    }
    setClinics(data.items);
    setClinicTotal(data.total);
    setTotals(data.totals);
  }, [clinicTab, clinicOffset, clinicLimit]);

  const reload = useCallback(async () => {
    setActionError(null);
    const results = await Promise.allSettled([loadRegistrations(), loadClinics()]);
    const rejections = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (rejections.length > 0) {
      const firstReason = rejections[0].reason;
      const msg =
        firstReason instanceof ApiError
          ? firstReason.message
          : firstReason instanceof Error
            ? firstReason.message
            : 'Failed to load platform data';
      setActionError(msg);
    }
  }, [loadRegistrations, loadClinics]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const stats = [
    {
      label: 'Registered clinics',
      value: totals.total,
      icon: Building2,
      iconClass: 'bg-primary/10 text-primary',
      cardClass: 'border-primary/25 bg-linear-to-br from-primary/10 via-card to-card',
    },
    {
      label: 'Pending registrations',
      value: totals.pending,
      icon: Clock3,
      iconClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      cardClass: 'border-amber-500/25 bg-linear-to-br from-amber-500/10 via-card to-card',
    },
    {
      label: 'Active clinics',
      value: totals.active,
      icon: CheckCircle2,
      iconClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      cardClass: 'border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card',
    },
    {
      label: 'Suspended clinics',
      value: totals.suspended,
      icon: Ban,
      iconClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      cardClass: 'border-rose-500/25 bg-linear-to-br from-rose-500/10 via-card to-card',
    },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Clinics</h1>
        <p className="text-sm text-muted-foreground">
          Review registrations, approve clinics, and manage status.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => (
          <Card key={item.label} className={item.cardClass}>
            <CardHeader className="pb-3">
              <div className={`mb-3 flex size-9 items-center justify-center rounded-lg ${item.iconClass}`}>
                <item.icon className="size-4" />
              </div>
              <CardDescription>{item.label}</CardDescription>
              <CardTitle className="text-3xl">{item.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {actionError ? (
        <div className="flex items-center justify-between rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <span>{actionError}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      ) : null}

      <Tabs value={section} onValueChange={(value) => setSection(value as typeof section)}>
        <TabsList>
          <TabsTrigger value="registrations">Clinic registrations</TabsTrigger>
          <TabsTrigger value="clinics">Clinics</TabsTrigger>
        </TabsList>
        <TabsContent value="registrations">
      <Card className="overflow-hidden">
        <CardHeader className="gap-4">
          <CardTitle>Clinic registrations</CardTitle>
          <Tabs
            value={regTab}
            onValueChange={(value) => {
              setRegTab(value as typeof regTab);
              setRegOffset(0);
            }}
          >
            <TabsList>
              <TabsTrigger value="PENDING_APPROVAL">Pending</TabsTrigger>
              <TabsTrigger value="APPROVED">Approved</TabsTrigger>
              <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="px-0 pt-0 pb-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Clinic</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Schema</TableHead>
                <TableHead>Provisioning</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registrations.map((reg) => (
                <TableRow key={reg.id} className="align-top">
                  <TableCell className="whitespace-normal">
                    {reg.tenant?.id ? (
                      <Link
                        to={`/platform-admin/clinics/${reg.tenant.id}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {reg.clinicName}
                      </Link>
                    ) : (
                      <div className="font-medium text-foreground">{reg.clinicName}</div>
                    )}
                    <div className="text-xs text-muted-foreground">{reg.ownerName}</div>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div>{reg.email}</div>
                    <div className="text-xs text-muted-foreground">{reg.mobile}</div>
                  </TableCell>
                  <TableCell>{new Date(reg.createdAt).toLocaleString()}</TableCell>
                  <TableCell>
                    <Badge tone={statusTone(reg.status)}>{reg.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <code className="text-xs text-muted-foreground">
                      {reg.tenant?.schemaName ?? '—'}
                    </code>
                  </TableCell>
                  <TableCell>
                    <Badge
                      tone={statusTone(
                        reg.tenant?.provisioningStatus ?? reg.tenant?.status ?? 'pending',
                      )}
                    >
                      {reg.tenant?.provisioningStatus ?? reg.tenant?.status ?? 'NOT_STARTED'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {reg.status === 'PENDING_APPROVAL' ? (
                        <>
                          <TableActionButton
                            label={`Approve ${reg.clinicName}`}
                            tone="success"
                            disabled={busyId === reg.id}
                            onClick={() =>
                              setPendingAction({
                                kind: 'approve',
                                targetId: reg.id,
                                clinicName: reg.clinicName,
                              })
                            }
                          >
                            <Check className="size-3.5" />
                          </TableActionButton>
                          <TableActionButton
                            label={`Reject ${reg.clinicName}`}
                            tone="destructive"
                            disabled={busyId === reg.id}
                            onClick={() =>
                              setPendingAction({
                                kind: 'reject',
                                targetId: reg.id,
                                clinicName: reg.clinicName,
                              })
                            }
                          >
                            <X className="size-3.5" />
                          </TableActionButton>
                        </>
                      ) : null}
                      {reg.tenant?.status === 'ACTIVE' ? (
                        <TableActionButton
                          label={`Suspend ${reg.clinicName}`}
                          tone="destructive"
                          disabled={busyId === reg.tenant.id}
                          onClick={() =>
                            setPendingAction({
                              kind: 'suspend',
                              targetId: reg.tenant!.id,
                              clinicName: reg.clinicName,
                            })
                          }
                        >
                          <Power className="size-3.5" />
                        </TableActionButton>
                      ) : null}
                      {reg.tenant?.status === 'SUSPENDED' ? (
                        <TableActionButton
                          label={`Reactivate ${reg.clinicName}`}
                          tone="success"
                          disabled={busyId === reg.tenant.id}
                          onClick={() =>
                            setPendingAction({
                              kind: 'reactivate',
                              targetId: reg.tenant!.id,
                              clinicName: reg.clinicName,
                            })
                          }
                        >
                          <Power className="size-3.5" />
                        </TableActionButton>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {registrations.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No registrations in this tab.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
          <div className="border-t border-border/70 bg-muted/20 px-4 py-3">
            <TablePagination
              total={regTotal}
              limit={regLimit}
              offset={regOffset}
              pageSizeOptions={[10, 20, 30, 50]}
              onPageChange={setRegOffset}
              onLimitChange={(newLimit) => {
                setRegLimit(newLimit);
                setRegOffset(0);
              }}
            />
          </div>
        </CardContent>
      </Card>
        </TabsContent>
        <TabsContent value="clinics">
      <Card className="overflow-hidden">
        <CardHeader className="gap-4">
          <div>
            <CardTitle>Clinics</CardTitle>
            <CardDescription>Open a clinic to see its profile and SMS history.</CardDescription>
          </div>
          <Tabs
            value={clinicTab}
            onValueChange={(value) => {
              setClinicTab(value as typeof clinicTab);
              setClinicOffset(0);
            }}
          >
            <TabsList>
              <TabsTrigger value="ACTIVE">Approved</TabsTrigger>
              <TabsTrigger value="PROVISIONING">Pending</TabsTrigger>
              <TabsTrigger value="SUSPENDED">Suspended</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="px-0 pt-0 pb-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Clinic</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>SMS</TableHead>
                <TableHead>Provisioning</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clinics.map((clinic) => (
                <TableRow key={clinic.id}>
                  <TableCell>
                    <Link
                      to={`/platform-admin/clinics/${clinic.id}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {clinic.clinicName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge tone={statusTone(clinic.status)}>{clinic.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {clinic.smsEnabled ? (
                      <Badge tone="active">Active</Badge>
                    ) : (
                      <Badge tone="suspended">Disabled</Badge>
                    )}
                  </TableCell>
                  <TableCell>{clinic.provisioningStatus}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <TableActionButton asChild label={`View ${clinic.clinicName}`}>
                        <Link to={`/platform-admin/clinics/${clinic.id}`}>
                          <Eye className="size-3.5" />
                        </Link>
                      </TableActionButton>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {clinics.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No clinics in this tab.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
          <div className="border-t border-border/70 bg-muted/20 px-4 py-3">
            <TablePagination
              total={clinicTotal}
              limit={clinicLimit}
              offset={clinicOffset}
              pageSizeOptions={[10, 20, 30, 50]}
              onPageChange={setClinicOffset}
              onLimitChange={(newLimit) => {
                setClinicLimit(newLimit);
                setClinicOffset(0);
              }}
            />
          </div>
        </CardContent>
      </Card>
        </TabsContent>
      </Tabs>

      <ConfirmActionDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={
          pendingAction?.kind === 'approve'
            ? `Approve ${pendingAction.clinicName}?`
            : pendingAction?.kind === 'reject'
              ? `Reject ${pendingAction.clinicName}?`
              : pendingAction?.kind === 'suspend'
                ? `Suspend ${pendingAction.clinicName}?`
                : `Reactivate ${pendingAction?.clinicName ?? 'clinic'}?`
        }
        description={
          pendingAction?.kind === 'approve'
            ? 'This will approve the registration and provision a clinic workspace.'
            : pendingAction?.kind === 'reject'
              ? 'This clinic registration request will be rejected.'
              : pendingAction?.kind === 'suspend'
                ? 'Clinic users will be blocked from signing in until the clinic is reactivated.'
                : 'Clinic users will regain access to their workspace.'
        }
        confirmLabel={
          pendingAction?.kind === 'approve'
            ? 'Approve'
            : pendingAction?.kind === 'reject'
              ? 'Reject'
              : pendingAction?.kind === 'suspend'
                ? 'Suspend'
                : 'Reactivate'
        }
        tone={pendingAction?.kind === 'reject' || pendingAction?.kind === 'suspend' ? 'destructive' : 'default'}
        busy={Boolean(pendingAction && busyId === pendingAction.targetId)}
        onConfirm={async () => {
          if (!pendingAction) return;
          setBusyId(pendingAction.targetId);
          setActionError(null);
          try {
            if (pendingAction.kind === 'approve') {
              await api(`/platform/registrations/${pendingAction.targetId}/approve`, {
                method: 'POST',
                json: {},
              });
            } else if (pendingAction.kind === 'reject') {
              await api(`/platform/registrations/${pendingAction.targetId}/reject`, {
                method: 'POST',
                json: { reason: 'Rejected by administrator' },
              });
            } else if (pendingAction.kind === 'suspend') {
              await api(`/platform/clinics/${pendingAction.targetId}/suspend`, {
                method: 'POST',
                json: {},
              });
            } else {
              await api(`/platform/clinics/${pendingAction.targetId}/reactivate`, {
                method: 'POST',
                json: {},
              });
            }
            setPendingAction(null);
            await reload();
          } catch (error) {
            setActionError(
              error instanceof ApiError ? error.message : 'Action failed',
            );
          } finally {
            setBusyId(null);
          }
        }}
      />
    </div>
  );
}

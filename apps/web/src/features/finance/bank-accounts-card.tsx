import { useState } from 'react';
import { Building2, Loader2, Pencil, Plus, Star, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';
import {
  createFinanceAccount,
  formatLkr,
  updateFinanceAccount,
  useFinanceAccounts,
  useInvalidateFinanceAccounts,
  type FinanceAccount,
  type FinanceAccountType,
} from './finance-api';

type FormState = {
  id: string | null;
  accountType: FinanceAccountType;
  name: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  odLimit: string;
  openingBalance: string;
  openingBalanceDate: string;
  isDefault: boolean;
};

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_FORM: FormState = {
  id: null,
  accountType: 'BANK',
  name: '',
  bankName: '',
  branchName: '',
  accountNumber: '',
  odLimit: '0',
  openingBalance: '0',
  openingBalanceDate: todayStr(),
  isDefault: false,
};

export function BankAccountsCard() {
  const { data, isLoading } = useFinanceAccounts({ includeInactive: true });
  const invalidate = useInvalidateFinanceAccounts();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const accounts = data?.items ?? [];

  function openCreate(type: FinanceAccountType = 'BANK') {
    setForm({ ...EMPTY_FORM, accountType: type, openingBalanceDate: todayStr() });
    setOpen(true);
  }

  function openEdit(acc: FinanceAccount) {
    setForm({
      id: acc.id,
      accountType: acc.accountType,
      name: acc.name,
      bankName: acc.bankName ?? '',
      branchName: acc.branchName ?? '',
      accountNumber: acc.accountNumber ?? '',
      odLimit: String(acc.odLimit ?? 0),
      openingBalance: String(acc.openingBalance ?? 0),
      openingBalanceDate: acc.openingBalanceDate || todayStr(),
      isDefault: acc.isDefault,
    });
    setOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      notify.error('Account name is required');
      return;
    }
    setSaving(true);
    try {
      const basePayload = {
        name: form.name.trim(),
        bankName: form.bankName.trim() || undefined,
        branchName: form.branchName.trim() || undefined,
        accountNumber: form.accountNumber.trim() || undefined,
        odLimit: form.accountType === 'BANK' ? Number(form.odLimit || 0) : 0,
        openingBalance: Number(form.openingBalance || 0),
        openingBalanceDate: form.openingBalanceDate || todayStr(),
        isDefault: form.isDefault,
      };
      if (form.id) {
        await updateFinanceAccount(form.id, basePayload);
        notify.success('Account updated');
      } else {
        await createFinanceAccount({
          ...basePayload,
          accountType: form.accountType,
        });
        notify.success('Account added');
      }
      await invalidate();
      setOpen(false);
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Unable to save account');
    } finally {
      setSaving(false);
    }
  }

  async function toggleDefault(acc: FinanceAccount) {
    setBusyId(acc.id);
    try {
      await updateFinanceAccount(acc.id, { isDefault: true, active: true });
      await invalidate();
      notify.success(`${acc.name} set as default ${acc.accountType === 'BANK' ? 'bank' : 'cash'} account`);
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Unable to update default account');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(acc: FinanceAccount) {
    setBusyId(acc.id);
    try {
      await updateFinanceAccount(acc.id, { active: !acc.active });
      await invalidate();
      notify.success(acc.active ? `${acc.name} deactivated` : `${acc.name} reactivated`);
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Unable to update account status');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Bank &amp; Cash Accounts</CardTitle>
            <CardDescription>
              Manage clinic bank accounts and cash drawers used for invoice payments, refunds, supplier settlements, doctor payouts, and lab expenses.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => openCreate('CASH')}>
              <Plus className="mr-1.5 size-3.5" />
              Add Cash Drawer
            </Button>
            <Button type="button" size="sm" onClick={() => openCreate('BANK')}>
              <Plus className="mr-1.5 size-3.5" />
              Add Bank Account
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading accounts…
            </div>
          ) : accounts.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No accounts configured yet.</p>
          ) : (
            <div className="divide-y rounded-lg border">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`flex flex-wrap items-center justify-between gap-3 p-3.5 ${
                    acc.active ? '' : 'bg-muted/40 opacity-70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                      {acc.accountType === 'BANK' ? (
                        <Building2 className="size-4 text-primary" />
                      ) : (
                        <Wallet className="size-4 text-emerald-600" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{acc.name}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {acc.accountType}
                        </Badge>
                        {acc.isDefault ? (
                          <Badge className="gap-1 bg-emerald-600 text-[10px] hover:bg-emerald-600">
                            <Star className="size-2.5 fill-current" />
                            Default
                          </Badge>
                        ) : null}
                        {!acc.active ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Inactive
                          </Badge>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {acc.accountType === 'BANK'
                          ? [acc.bankName, acc.branchName, acc.accountNumber]
                              .filter(Boolean)
                              .join(' · ') || 'Bank account'
                          : 'Physical cash drawer'}
                        {acc.accountType === 'BANK' && acc.odLimit > 0
                          ? ` · OD: ${formatLkr(acc.odLimit)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums">
                        {formatLkr(acc.currentBalance)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Opening: {formatLkr(acc.openingBalance)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {acc.active && !acc.isDefault ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busyId === acc.id}
                          onClick={() => void toggleDefault(acc)}
                        >
                          Set default
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-8"
                        onClick={() => openEdit(acc)}
                        title="Edit account"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Switch
                        checked={acc.active}
                        disabled={busyId === acc.id}
                        onCheckedChange={() => void toggleActive(acc)}
                        aria-label={`Toggle ${acc.name} active`}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {form.id
                ? 'Edit Account'
                : form.accountType === 'BANK'
                  ? 'Add Bank Account'
                  : 'Add Cash Drawer'}
            </DialogTitle>
            <DialogDescription>
              Balances update automatically from all linked transactions posted to the Money Ledger.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="fa-name">Account Name</Label>
              <Input
                id="fa-name"
                placeholder={form.accountType === 'BANK' ? 'e.g. BOC Current Account' : 'e.g. Reception Cash Drawer'}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            {form.accountType === 'BANK' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="fa-bank">Bank Name</Label>
                  <Input
                    id="fa-bank"
                    placeholder="e.g. Bank of Ceylon"
                    value={form.bankName}
                    onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="fa-branch">Branch</Label>
                  <Input
                    id="fa-branch"
                    placeholder="e.g. Colombo Main"
                    value={form.branchName}
                    onChange={(e) => setForm((f) => ({ ...f, branchName: e.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5 sm:col-span-2">
                  <Label htmlFor="fa-number">Account Number</Label>
                  <Input
                    id="fa-number"
                    placeholder="e.g. 001234567890"
                    value={form.accountNumber}
                    onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value }))}
                  />
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="fa-opening">Opening Balance (LKR)</Label>
                <Input
                  id="fa-opening"
                  type="number"
                  step="0.01"
                  value={form.openingBalance}
                  onChange={(e) => setForm((f) => ({ ...f, openingBalance: e.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="fa-opening-date">Opening Balance Date</Label>
                <Input
                  id="fa-opening-date"
                  type="date"
                  value={form.openingBalanceDate}
                  onChange={(e) => setForm((f) => ({ ...f, openingBalanceDate: e.target.value }))}
                />
              </div>
            </div>

            {form.accountType === 'BANK' ? (
              <div className="grid gap-1.5">
                <Label htmlFor="fa-od">Overdraft (OD) Limit (LKR)</Label>
                <Input
                  id="fa-od"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.odLimit}
                  onChange={(e) => setForm((f) => ({ ...f, odLimit: e.target.value }))}
                />
              </div>
            ) : null}

            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <p className="text-sm font-medium">Set as default {form.accountType === 'BANK' ? 'bank' : 'cash'} account</p>
                <p className="text-xs text-muted-foreground">
                  Pre-selected automatically in payment and payout forms.
                </p>
              </div>
              <Switch
                checked={form.isDefault}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, isDefault: checked }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void handleSave()}>
              {saving ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : null}
              {form.id ? 'Save Changes' : 'Create Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

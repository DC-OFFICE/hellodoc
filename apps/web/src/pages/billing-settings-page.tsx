import { useEffect, useState } from 'react';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { BankAccountsCard } from '@/features/finance/bank-accounts-card';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';

type Settings = {
  displayName: string;
  address: string;
  contact: string;
  receiptFooter: string;
  requireReceptionPaymentBeforePos: boolean;
};

export function BillingSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingPosGate, setTogglingPosGate] = useState(false);
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const nextSettings = await api<Settings>('/clinic/billing/settings');
    setSettings(nextSettings);
    setDraft(nextSettings);
  }

  useEffect(() => {
    void reload().catch((err: unknown) =>
      setError(err instanceof ApiError ? err.message : 'Unable to load billing'),
    );
  }, []);

  if (!settings || !draft) {
    if (error) {
      return <p className="text-sm text-destructive">{error}</p>;
    }
    return (
      <div className="flex h-48 items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-primary" />
        <span>Loading billing settings…</span>
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = await api<Settings>('/clinic/billing/settings', {
        method: 'PATCH',
        toast: false,
        json: {
          displayName: draft.displayName,
          address: draft.address,
          contact: draft.contact,
          receiptFooter: draft.receiptFooter,
        },
      });
      setSettings(saved);
      setDraft(saved);
      setIsEditing(false);
      notify.success('Billing settings saved');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Settings were not saved';
      setError(msg);
      notify.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePosGate = async (checked: boolean) => {
    setTogglingPosGate(true);
    setError(null);
    try {
      const saved = await api<Settings>('/clinic/billing/settings', {
        method: 'PATCH',
        toast: false,
        json: { requireReceptionPaymentBeforePos: checked },
      });
      setSettings(saved);
      setDraft((prev) =>
        prev ? { ...prev, requireReceptionPaymentBeforePos: saved.requireReceptionPaymentBeforePos } : saved,
      );
      notify.success(
        checked
          ? 'Strict mode enabled: reception payment required before POS'
          : 'Flexible mode enabled: POS allowed without prior reception payment',
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to update POS payment rule';
      setError(msg);
      notify.error(msg);
    } finally {
      setTogglingPosGate(false);
    }
  };

  const handleCancelEdit = () => {
    setDraft(settings);
    setIsEditing(false);
    setError(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-xl font-bold tracking-tight sm:text-2xl">
              Billing settings
            </CardTitle>
            <CardDescription>Clinic details printed on receipts and invoices.</CardDescription>
          </div>
          {!isEditing && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(settings);
                setIsEditing(true);
              }}
            >
              <Pencil className="mr-1.5 size-3.5" />
              Edit
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Display name</Label>
            <Input
              disabled={!isEditing || saving}
              value={draft.displayName}
              onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Input
              disabled={!isEditing || saving}
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Contact</Label>
            <Input
              disabled={!isEditing || saving}
              value={draft.contact}
              onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Receipt footer</Label>
            <Input
              disabled={!isEditing || saving}
              value={draft.receiptFooter}
              onChange={(e) => setDraft({ ...draft, receiptFooter: e.target.value })}
            />
          </div>
          {isEditing && (
            <div className="flex items-center gap-2 pt-1">
              <Button type="button" disabled={saving} onClick={() => void handleSave()}>
                {saving ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Check className="mr-1.5 size-4" />
                )}
                {saving ? 'Saving...' : 'Save settings'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={handleCancelEdit}
              >
                <X className="mr-1.5 size-4" />
                Cancel
              </Button>
            </div>
          )}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-semibold">POS &amp; Payment Flow</CardTitle>
            <CardDescription>
              Control whether reception fees must be paid before pharmacy/lab POS checkout.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-start justify-between gap-4 rounded-lg border bg-muted/20 p-3">
              <div className="space-y-0.5">
                <Label htmlFor="require-reception-payment-pos" className="cursor-pointer text-sm font-medium">
                  Require reception payment before POS
                </Label>
                <p className="text-xs text-muted-foreground">
                  When enabled, clinic and consultant fees must be settled at reception before a
                  patient&apos;s prescription or lab order can be checked out in POS. When disabled,
                  either payment can be completed first.
                </p>
              </div>
              <Switch
                id="require-reception-payment-pos"
                disabled={togglingPosGate}
                checked={settings.requireReceptionPaymentBeforePos}
                onCheckedChange={(checked) => void handleTogglePosGate(checked)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Invite cashier</CardTitle>
            <CardDescription>Send a cashier invitation email for clinic billing and POS.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                placeholder="cashier@clinic.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={inviting || !email.trim()}
              onClick={async () => {
                setError(null);
                setInviting(true);
                try {
                  const result = await api<{ sent: boolean; email: string }>('/clinic/staff/cashier-invitations', {
                    method: 'POST',
                    toast: false,
                    json: { email },
                  });
                  setEmail('');
                  notify.success(`Invitation email sent to ${result.email}`);
                } catch (err) {
                  const msg = err instanceof ApiError ? err.message : 'Invitation was not sent';
                  setError(msg);
                  notify.error(msg);
                } finally {
                  setInviting(false);
                }
              }}
            >
              {inviting ? 'Sending…' : 'Send invitation'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <BankAccountsCard />
    </div>
  );
}

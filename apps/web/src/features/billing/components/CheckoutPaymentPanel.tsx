import { Banknote, Building2, CheckCircle2, CreditCard, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FinanceAccountSelect } from '@/features/finance/finance-account-select';

export type CheckoutPaymentMethod = 'CASH' | 'CARD_EXTERNAL' | 'BANK_TRANSFER';

export type SplitPaymentLine = {
  id: string;
  method: CheckoutPaymentMethod;
  amount: string;
  accountId: string;
};

const METHOD_META: Record<
  CheckoutPaymentMethod,
  { label: string; shortLabel: string; Icon: typeof Banknote }
> = {
  CASH: { label: 'Cash', shortLabel: 'Cash', Icon: Banknote },
  CARD_EXTERNAL: { label: 'Card (POS)', shortLabel: 'Card', Icon: CreditCard },
  BANK_TRANSFER: { label: 'Bank Transfer', shortLabel: 'Bank', Icon: Building2 },
};

export function formatCheckoutMethods(methods: CheckoutPaymentMethod[]): string {
  const unique = Array.from(new Set(methods));
  return unique.map((m) => METHOD_META[m]?.shortLabel ?? m).join(' + ');
}

export function createSplitLine(
  method: CheckoutPaymentMethod,
  amount = '',
): SplitPaymentLine {
  return {
    id: crypto.randomUUID(),
    method,
    amount,
    accountId: '',
  };
}

export function getSplitTotals(lines: SplitPaymentLine[], grandTotal: number) {
  const allocated = lines.reduce((sum, line) => {
    const val = Number.parseFloat(line.amount);
    return sum + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
  const roundedAllocated = Math.round(allocated * 100) / 100;
  const roundedTotal = Math.round(grandTotal * 100) / 100;
  const remaining = Math.round((roundedTotal - roundedAllocated) * 100) / 100;
  const hasInvalidLine = lines.some((line) => {
    const val = Number.parseFloat(line.amount);
    return !Number.isFinite(val) || val <= 0;
  });
  return {
    allocated: roundedAllocated,
    remaining,
    isOverpaid: remaining < -0.005,
    isBalanced: Math.abs(remaining) <= 0.005,
    hasInvalidLine,
  };
}

type Props = {
  grandTotal: number;
  allowedMethods?: CheckoutPaymentMethod[];
  paymentMethod: CheckoutPaymentMethod;
  onPaymentMethodChange: (method: CheckoutPaymentMethod) => void;
  accountId: string;
  onAccountIdChange: (id: string) => void;
  tenderedCash: string;
  onTenderedCashChange: (val: string) => void;
  splitEnabled: boolean;
  onSplitEnabledChange: (enabled: boolean) => void;
  splitLines: SplitPaymentLine[];
  onSplitLinesChange: (lines: SplitPaymentLine[]) => void;
  cashInputLabel?: string;
};

export function CheckoutPaymentPanel({
  grandTotal,
  allowedMethods = ['CASH', 'CARD_EXTERNAL', 'BANK_TRANSFER'],
  paymentMethod,
  onPaymentMethodChange,
  accountId,
  onAccountIdChange,
  tenderedCash,
  onTenderedCashChange,
  splitEnabled,
  onSplitEnabledChange,
  splitLines,
  onSplitLinesChange,
  cashInputLabel = 'Amount Payable (LKR)',
}: Props) {
  const tenderedNumber =
    tenderedCash.trim() === '' ? grandTotal : Number.parseFloat(tenderedCash) || 0;
  const isShortCash =
    !splitEnabled &&
    paymentMethod === 'CASH' &&
    tenderedCash.trim() !== '' &&
    tenderedNumber < grandTotal;
  const changeDue =
    !splitEnabled && paymentMethod === 'CASH' && tenderedNumber > grandTotal
      ? tenderedNumber - grandTotal
      : 0;

  const splitTotals = getSplitTotals(splitLines, grandTotal);

  const handleToggleSplit = () => {
    if (!splitEnabled) {
      const firstMethod = allowedMethods[0] ?? 'CASH';
      const secondMethod =
        allowedMethods.find((m) => m !== firstMethod) ?? firstMethod;
      const half = Math.floor((grandTotal / 2) * 100) / 100;
      const rest = Math.max(0, Math.round((grandTotal - half) * 100) / 100);
      onSplitLinesChange([
        createSplitLine(firstMethod, grandTotal > 0 ? half.toFixed(2) : ''),
        createSplitLine(secondMethod, grandTotal > 0 ? rest.toFixed(2) : ''),
      ]);
      onSplitEnabledChange(true);
    } else {
      onSplitEnabledChange(false);
    }
  };

  const updateLine = (id: string, patch: Partial<SplitPaymentLine>) => {
    onSplitLinesChange(
      splitLines.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
  };

  const removeLine = (id: string) => {
    if (splitLines.length <= 1) return;
    onSplitLinesChange(splitLines.filter((line) => line.id !== id));
  };

  const addLine = () => {
    if (splitLines.length >= 10) return;
    const rem = splitTotals.remaining > 0 ? splitTotals.remaining.toFixed(2) : '';
    const nextMethod = allowedMethods[splitLines.length % allowedMethods.length] ?? 'CASH';
    onSplitLinesChange([...splitLines, createSplitLine(nextMethod, rem)]);
  };

  return (
    <div className="shrink-0 space-y-2.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-medium text-muted-foreground">Payment Method</Label>
        <button
          type="button"
          onClick={handleToggleSplit}
          className={`text-[11px] font-medium transition-colors cursor-pointer ${
            splitEnabled
              ? 'text-muted-foreground hover:text-foreground underline'
              : 'text-primary hover:underline'
          }`}
        >
          {splitEnabled ? 'Use single payment' : '+ Split payment'}
        </button>
      </div>

      {!splitEnabled ? (
        <>
          <div className="grid grid-cols-3 gap-2">
            {allowedMethods.map((m) => {
              const meta = METHOD_META[m];
              const Icon = meta.Icon;
              const active = paymentMethod === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onPaymentMethodChange(m);
                    onAccountIdChange('');
                  }}
                  className={`relative flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs transition-all cursor-pointer ${
                    active
                      ? 'border-primary bg-primary/10 font-semibold text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted/50'
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{meta.label}</span>
                  {active ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {paymentMethod === 'CASH' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/25 px-3 py-1.5 text-xs">
                <span className="shrink-0 text-muted-foreground">{cashInputLabel}</span>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={tenderedCash}
                  onChange={(e) => onTenderedCashChange(e.target.value)}
                  placeholder={grandTotal.toFixed(2)}
                  className="h-7 w-32 text-right font-mono text-xs"
                />
              </div>
              <div
                className={`flex items-center justify-between rounded-xl border px-3 py-1.5 ${
                  isShortCash
                    ? 'border-destructive/30 bg-destructive/5'
                    : 'border-emerald-500/25 bg-emerald-500/8'
                }`}
              >
                <span className="text-xs font-medium text-muted-foreground">Change Due</span>
                <span
                  className={`font-mono text-sm font-bold ${
                    isShortCash
                      ? 'text-destructive'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isShortCash ? 'Insufficient Cash' : `LKR ${changeDue.toFixed(2)}`}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1 rounded-xl border border-border bg-muted/20 px-3 py-2">
              <Label className="text-[11px] text-muted-foreground">
                Bank Account
              </Label>
              <FinanceAccountSelect
                method={paymentMethod}
                value={accountId}
                onChange={onAccountIdChange}
                className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
              />
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-2.5">
          <div className="max-h-48 space-y-2 overflow-y-auto pr-0.5">
            {splitLines.map((line, index) => (
              <div
                key={line.id}
                className="space-y-1.5 rounded-lg border border-border/80 bg-background p-2"
              >
                <div className="flex items-center gap-1.5">
                  <select
                    value={line.method}
                    onChange={(e) =>
                      updateLine(line.id, {
                        method: e.target.value as CheckoutPaymentMethod,
                        accountId: '',
                      })
                    }
                    className="h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {allowedMethods.map((m) => (
                      <option key={m} value={m}>
                        {METHOD_META[m].label}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={line.amount}
                    onChange={(e) => updateLine(line.id, { amount: e.target.value })}
                    placeholder="0.00"
                    aria-label={`Payment line ${index + 1} amount`}
                    className="h-8 w-28 text-right font-mono text-xs"
                  />
                  {splitLines.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      aria-label="Remove payment line"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
                <FinanceAccountSelect
                  method={line.method}
                  value={line.accountId}
                  onChange={(nextAccountId) =>
                    updateLine(line.id, { accountId: nextAccountId })
                  }
                  className="h-7 w-full rounded-md border border-input bg-background px-2 text-[11px]"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addLine}
              disabled={splitLines.length >= 10}
              className="h-7 gap-1 px-2 text-[11px] cursor-pointer"
            >
              <Plus className="size-3" />
              Add Line
            </Button>
            <div className="text-right text-[11px] tabular-nums">
              <span className="text-muted-foreground">Paid: </span>
              <span className="font-semibold">LKR {splitTotals.allocated.toFixed(2)}</span>
              {splitTotals.isOverpaid ? (
                <span className="ml-2 font-semibold text-destructive">
                  Over by LKR {Math.abs(splitTotals.remaining).toFixed(2)}
                </span>
              ) : splitTotals.remaining > 0.005 ? (
                <span className="ml-2 font-semibold text-amber-600 dark:text-amber-400">
                  Due: LKR {splitTotals.remaining.toFixed(2)}
                </span>
              ) : (
                <span className="ml-2 font-semibold text-emerald-600 dark:text-emerald-400">
                  Balanced
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

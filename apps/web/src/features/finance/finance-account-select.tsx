import { useEffect } from 'react';
import {
  defaultAccountIdForMethod,
  useFinanceAccounts,
  type FinanceAccountType,
} from './finance-api';

type Props = {
  /** Payment method string (CASH, BANK_TRANSFER, CARD_EXTERNAL, CARD, etc.) */
  method: string;
  value: string;
  onChange: (accountId: string) => void;
  /** Restrict explicitly to CASH or BANK accounts instead of deriving from method */
  accountType?: FinanceAccountType;
  disabled?: boolean;
  className?: string;
  id?: string;
  placeholder?: string;
};

export function FinanceAccountSelect({
  method,
  value,
  onChange,
  accountType,
  disabled,
  className,
  id,
  placeholder,
}: Props) {
  const { data } = useFinanceAccounts();
  const accounts = data?.items ?? [];

  const targetType: FinanceAccountType =
    accountType ?? (method.trim().toUpperCase() === 'CASH' ? 'CASH' : 'BANK');

  const filtered = accounts.filter((a) => a.active && a.accountType === targetType);
  const options = filtered.length > 0 ? filtered : accounts.filter((a) => a.active);

  useEffect(() => {
    if (options.length === 0) return;
    const exists = options.some((a) => a.id === value);
    if (!exists) {
      const next = defaultAccountIdForMethod(options, targetType);
      if (next && next !== value) {
        onChange(next);
      }
    }
  }, [options, targetType, value, onChange]);

  return (
    <select
      id={id}
      disabled={disabled || options.length === 0}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={
        className ??
        'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'
      }
    >
      {options.length === 0 ? (
        <option value="">{placeholder ?? 'No active account found'}</option>
      ) : (
        options.map((acc) => (
          <option key={acc.id} value={acc.id}>
            {acc.name}
            {acc.accountNumber ? ` (${acc.accountNumber})` : ''}
            {acc.isDefault ? ' • Default' : ''}
          </option>
        ))
      )}
    </select>
  );
}

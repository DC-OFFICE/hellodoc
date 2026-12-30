import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  formatLkr,
  TX_CATEGORY_LABELS,
  type FinanceLedgerItem,
} from './finance-api';

type Props = {
  items: FinanceLedgerItem[];
  loading?: boolean;
  openingBalance?: number;
  closingBalance?: number;
  from?: string;
  to?: string;
  showAccount?: boolean;
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-LK', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LedgerTable({
  items,
  loading,
  openingBalance,
  closingBalance,
  from,
  to,
  showAccount,
}: Props) {
  const colSpan = showAccount ? 9 : 8;
  const displayItems = [...items].reverse();
  const totalCredit = items.reduce(
    (sum, r) => sum + (r.direction === 'CREDIT' ? r.amount : 0),
    0,
  );
  const totalDebit = items.reduce(
    (sum, r) => sum + (r.direction === 'DEBIT' ? r.amount : 0),
    0,
  );

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead className="whitespace-nowrap text-[11px]">DATE &amp; TIME</TableHead>
            <TableHead className="whitespace-nowrap text-[11px]">REFERENCE</TableHead>
            {showAccount ? (
              <TableHead className="whitespace-nowrap text-[11px]">ACCOUNT</TableHead>
            ) : null}
            <TableHead className="whitespace-nowrap text-[11px]">TYPE</TableHead>
            <TableHead className="text-[11px]">DESCRIPTION</TableHead>
            <TableHead className="whitespace-nowrap text-[11px]">PARTY</TableHead>
            <TableHead className="whitespace-nowrap text-right text-[11px] text-emerald-700 dark:text-emerald-400">
              CREDIT (LKR)
            </TableHead>
            <TableHead className="whitespace-nowrap text-right text-[11px] text-rose-700 dark:text-rose-400">
              DEBIT (LKR)
            </TableHead>
            <TableHead className="whitespace-nowrap text-right text-[11px]">
              BALANCE (LKR)
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {closingBalance !== undefined && !loading ? (
            <TableRow className="bg-muted/25 font-medium">
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                {to || '—'}
              </TableCell>
              <TableCell />
              {showAccount ? <TableCell /> : null}
              <TableCell />
              <TableCell className="text-xs font-semibold text-foreground">
                Closing Balance
              </TableCell>
              <TableCell />
              <TableCell className="whitespace-nowrap text-right text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {totalCredit > 0 ? formatLkr(totalCredit) : '—'}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right text-xs font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                {totalDebit > 0 ? formatLkr(totalDebit) : '—'}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right text-xs font-bold tabular-nums">
                {formatLkr(closingBalance)}
              </TableCell>
            </TableRow>
          ) : null}

          {loading ? (
            <TableRow>
              <TableCell colSpan={colSpan} className="py-10 text-center text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Loading ledger entries…
                </span>
              </TableCell>
            </TableRow>
          ) : displayItems.length === 0 ? (
            <TableRow>
              <TableCell colSpan={colSpan} className="py-10 text-center text-sm text-muted-foreground">
                No transactions found for the selected filters.
              </TableCell>
            </TableRow>
          ) : (
            displayItems.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {formatDateTime(row.txDate)}
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs font-medium">
                  {row.referenceNo}
                </TableCell>
                {showAccount ? (
                  <TableCell className="whitespace-nowrap text-xs">{row.accountName}</TableCell>
                ) : null}
                <TableCell className="whitespace-nowrap">
                  <Badge variant="outline" className="text-[10px]">
                    {TX_CATEGORY_LABELS[row.txCategory] ?? row.txCategory}
                  </Badge>
                </TableCell>
                <TableCell className="max-w-xs truncate text-xs" title={row.description}>
                  {row.description}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                  {row.partyName || '—'}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                  {row.direction === 'CREDIT' ? formatLkr(row.amount) : '—'}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-xs font-medium tabular-nums text-rose-600 dark:text-rose-400">
                  {row.direction === 'DEBIT' ? formatLkr(row.amount) : '—'}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-xs font-semibold tabular-nums">
                  {formatLkr(row.balanceAfter)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

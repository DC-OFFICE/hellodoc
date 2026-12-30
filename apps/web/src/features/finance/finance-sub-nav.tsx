import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Landmark, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { label: 'Cash Drawer', to: '/finance/cash-drawer', Icon: Wallet },
  { label: 'Banks', to: '/finance/banks', Icon: Landmark },
  { label: 'Money Ledger', to: '/finance/ledger', Icon: BookOpen },
] as const;

export function FinanceSubNav() {
  const { pathname } = useLocation();

  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-card p-1 shadow-xs">
      {ITEMS.map(({ label, to, Icon }) => {
        const active = pathname === to || pathname.startsWith(`${to}/`);
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
  );
}

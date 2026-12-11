import { CheckCircle2, Layers, PauseCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export interface CatalogSummaryCounts {
  totalAll: number;
  active: number;
  inactive: number;
}

interface CatalogSummaryCardsProps {
  title: string;
  counts: CatalogSummaryCounts;
}

export function CatalogSummaryCards({ title, counts }: CatalogSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Card className="border-teal-500/25 bg-linear-to-br from-teal-500/10 via-card to-card shadow-xs">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <Layers className="size-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total {title}</p>
            <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {counts.totalAll}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card shadow-xs">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Active</p>
            <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {counts.active}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-500/25 bg-linear-to-br from-amber-500/10 via-card to-card shadow-xs">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <PauseCircle className="size-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Inactive</p>
            <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {counts.inactive}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

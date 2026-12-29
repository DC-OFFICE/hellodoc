import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SessionsPageHeader({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
          Consultation Sessions
        </h1>
        <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">
          Manage doctor schedules, availability and consultation periods.
        </p>
      </div>
      <Button
        type="button"
        className="h-9 w-full shrink-0 cursor-pointer rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] sm:w-auto"
        onClick={onCreate}
      >
        <Plus className="size-4" />
        Create Session
      </Button>
    </div>
  );
}

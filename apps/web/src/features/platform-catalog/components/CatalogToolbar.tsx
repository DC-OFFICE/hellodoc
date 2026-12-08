import { Filter, LayoutGrid, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export type CatalogStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
export type CatalogViewMode = 'table' | 'cards';

interface CatalogToolbarProps {
  title: string;
  singular: string;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: CatalogStatusFilter;
  onStatusFilterChange: (value: CatalogStatusFilter) => void;
  viewMode: CatalogViewMode;
  onViewModeChange: (value: CatalogViewMode) => void;
  onAddClick: () => void;
}

export function CatalogToolbar({
  title,
  singular,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  onAddClick,
}: CatalogToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="catalog-search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Search ${title.toLowerCase()}…`}
            className="h-9 pl-8 text-sm"
          />
        </div>

        <div className="relative w-full sm:w-44">
          <Filter className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as CatalogStatusFilter)}
            className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-8 text-sm text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative w-36">
          <LayoutGrid className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <select
            aria-label="View mode"
            value={viewMode}
            onChange={(e) => onViewModeChange(e.target.value as CatalogViewMode)}
            className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-8 text-sm text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
          >
            <option value="table">Table View</option>
            <option value="cards">Card View</option>
          </select>
        </div>

        <Button
          type="button"
          onClick={onAddClick}
          className="h-9 shrink-0 gap-1.5 text-white! hover:text-white!"
        >
          <Plus className="size-4" />
          Add {singular}
        </Button>
      </div>
    </div>
  );
}

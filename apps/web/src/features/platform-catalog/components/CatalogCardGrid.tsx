import type { LucideIcon } from 'lucide-react';
import { FolderOpen, Plus, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CatalogItemCard, type CatalogItem } from './CatalogItemCard';

interface CatalogCardGridProps {
  items: CatalogItem[];
  title: string;
  singular: string;
  icon: LucideIcon;
  loading: boolean;
  hasFilters: boolean;
  editingId: string | null;
  editName: string;
  busyId: string | null;
  onEditNameChange: (value: string) => void;
  onStartEdit: (item: CatalogItem) => void;
  onCancelEdit: () => void;
  onSaveEdit: (item: CatalogItem) => void;
  onToggleStatus: (item: CatalogItem) => void;
  onClearFilters: () => void;
  onAddClick: () => void;
}

export function CatalogCardGrid({
  items,
  title,
  singular,
  icon: Icon,
  loading,
  hasFilters,
  editingId,
  editName,
  busyId,
  onEditNameChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleStatus,
  onClearFilters,
  onAddClick,
}: CatalogCardGridProps) {
  if (loading && items.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Card key={idx} className="h-[104px] animate-pulse border-border/60 bg-muted/30" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="border-dashed shadow-none">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          {hasFilters ? (
            <>
              <SearchX className="mb-2.5 size-8 text-muted-foreground/70" />
              <p className="text-sm font-medium text-foreground">
                No {title.toLowerCase()} match your search or filter
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try adjusting your search query or status filter.
              </p>
              <Button type="button" variant="outline" size="sm" className="mt-4" onClick={onClearFilters}>
                Clear filters
              </Button>
            </>
          ) : (
            <>
              <FolderOpen className="mb-2.5 size-8 text-muted-foreground/70" />
              <p className="text-sm font-medium text-foreground">
                No {title.toLowerCase()} added yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create your first {singular.toLowerCase()} to make it available across clinics.
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-4 gap-1.5 text-white! hover:text-white!"
                onClick={onAddClick}
              >
                <Plus className="size-3.5" />
                Add {singular}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      className={`grid grid-cols-1 gap-3 transition-opacity duration-150 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
        loading ? 'pointer-events-none opacity-60' : ''
      }`}
    >
      {items.map((item) => (
        <CatalogItemCard
          key={item.id}
          item={item}
          singular={singular}
          icon={Icon}
          isEditing={editingId === item.id}
          editName={editName}
          busy={busyId === item.id}
          onEditNameChange={onEditNameChange}
          onStartEdit={() => onStartEdit(item)}
          onCancelEdit={onCancelEdit}
          onSaveEdit={() => onSaveEdit(item)}
          onToggleStatus={() => onToggleStatus(item)}
        />
      ))}
    </div>
  );
}

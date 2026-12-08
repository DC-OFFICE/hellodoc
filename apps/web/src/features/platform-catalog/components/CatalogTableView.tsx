import type { LucideIcon } from 'lucide-react';
import { Check, FolderOpen, Pencil, Plus, Power, SearchX, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CatalogItem } from './CatalogItemCard';

interface CatalogTableViewProps {
  items: CatalogItem[];
  title: string;
  singular: string;
  icon: LucideIcon;
  offset: number;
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

export function CatalogTableView({
  items,
  title,
  singular,
  icon: Icon,
  offset,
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
}: CatalogTableViewProps) {
  if (loading) {
    return (
      <Card className="overflow-hidden shadow-xs">
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          Loading {title.toLowerCase()}…
        </CardContent>
      </Card>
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
    <Card className="overflow-hidden shadow-xs">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[60px] text-center">#</TableHead>
              <TableHead>{singular}</TableHead>
              <TableHead className="w-[130px]">Status</TableHead>
              <TableHead className="w-[130px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, idx) => {
              const isEditing = editingId === item.id;
              const busy = busyId === item.id;
              return (
                <TableRow key={item.id}>
                  <TableCell className="text-center font-mono text-xs text-muted-foreground">
                    {offset + idx + 1}
                  </TableCell>
                  <TableCell>
                    {isEditing ? (
                      <Input
                        value={editName}
                        onChange={(e) => onEditNameChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            onSaveEdit(item);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            onCancelEdit();
                          }
                        }}
                        aria-label={`Edit ${singular.toLowerCase()} name`}
                        className="h-8 max-w-xs text-sm"
                        autoFocus
                      />
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-teal-500/10 text-teal-600 dark:text-teal-400">
                          <Icon className="size-3.5" />
                        </div>
                        <span className="font-medium text-foreground">{item.name}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge tone={item.active ? 'active' : 'suspended'} className="gap-1.5">
                      <span
                        className={`size-1.5 rounded-full ${item.active ? 'bg-emerald-500' : 'bg-amber-500'}`}
                      />
                      {item.active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      {isEditing ? (
                        <>
                          <Button
                            size="icon-sm"
                            type="button"
                            disabled={busy}
                            title="Save changes"
                            aria-label={`Save ${item.name}`}
                            onClick={() => onSaveEdit(item)}
                            className="text-white! hover:text-white!"
                          >
                            <Check className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            type="button"
                            disabled={busy}
                            title="Cancel editing"
                            aria-label={`Cancel editing ${item.name}`}
                            onClick={onCancelEdit}
                          >
                            <X className="size-3.5" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            type="button"
                            title={`Edit ${singular.toLowerCase()}`}
                            aria-label={`Edit ${item.name}`}
                            onClick={() => onStartEdit(item)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            type="button"
                            disabled={busy}
                            className={
                              item.active
                                ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                                : 'text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400'
                            }
                            title={item.active ? `Deactivate ${singular.toLowerCase()}` : `Activate ${singular.toLowerCase()}`}
                            aria-label={item.active ? `Deactivate ${item.name}` : `Activate ${item.name}`}
                            onClick={() => onToggleStatus(item)}
                          >
                            <Power className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

import type { LucideIcon } from 'lucide-react';
import { Check, Pencil, Power, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export type CatalogItem = {
  id: string;
  name: string;
  nameNormalized: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

interface CatalogItemCardProps {
  item: CatalogItem;
  singular: string;
  icon: LucideIcon;
  isEditing: boolean;
  editName: string;
  busy: boolean;
  onEditNameChange: (value: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onToggleStatus: () => void;
}

export function CatalogItemCard({
  item,
  singular,
  icon: Icon,
  isEditing,
  editName,
  busy,
  onEditNameChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleStatus,
}: CatalogItemCardProps) {
  return (
    <Card className="h-full border-border/80 shadow-xs transition-colors hover:border-primary/40">
      <CardContent className="flex h-full flex-col justify-between gap-3 p-3.5">
        <div className="flex items-start gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <Icon className="size-4" />
          </div>

          <div className="min-w-0 flex-1">
            {isEditing ? (
              <Input
                value={editName}
                onChange={(e) => onEditNameChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onSaveEdit();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    onCancelEdit();
                  }
                }}
                aria-label={`Edit ${singular.toLowerCase()} name`}
                className="h-8 text-sm"
                autoFocus
              />
            ) : (
              <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground" title={item.name}>
                {item.name}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          <Badge tone={item.active ? 'active' : 'suspended'} className="gap-1.5">
            <span
              className={`size-1.5 rounded-full ${item.active ? 'bg-emerald-500' : 'bg-amber-500'}`}
            />
            {item.active ? 'Active' : 'Inactive'}
          </Badge>

          <div className="flex items-center gap-1">
            {isEditing ? (
              <>
                <Button
                  size="icon-sm"
                  type="button"
                  disabled={busy}
                  title="Save changes"
                  aria-label={`Save ${item.name}`}
                  onClick={onSaveEdit}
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
                  onClick={onStartEdit}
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
                  onClick={onToggleStatus}
                >
                  <Power className="size-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

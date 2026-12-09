import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';

type CatalogItem = { id: string; name: string };

export function CatalogCombobox({
  label,
  kind,
  value,
  selectedName,
  onChange,
  error,
}: {
  label: string;
  kind: 'specializations' | 'qualifications';
  value?: string;
  selectedName?: string;
  onChange: (id: string, name: string) => void;
  error?: string;
}) {
  const [q, setQ] = useState(selectedName ?? '');
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listShown = open && items.length > 0;

  useEffect(() => {
    setQ(selectedName ?? '');
  }, [selectedName]);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      api<CatalogItem[]>(`/clinic/catalog/${kind}?q=${encodeURIComponent(q.trim())}`, { toast: false })
        .then((data) => {
          if (!cancelled) setItems(data);
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [kind, q]);

  return (
    <div
      className="min-w-0 space-y-1.5"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Label>{label}</Label>
      <div className="relative">
        <Input
          ref={inputRef}
          value={q}
          placeholder={`Search ${label.toLowerCase()}…`}
          aria-invalid={Boolean(error)}
          className={q || value ? 'pr-8' : undefined}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          autoComplete="off"
        />
        {q || value ? (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            title={`Clear ${label.toLowerCase()}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQ('');
              onChange('', '');
              setOpen(true);
              inputRef.current?.focus();
            }}
            className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
        {listShown ? (
          <div
            className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 w-full overflow-auto rounded-md border border-border bg-popover text-popover-foreground shadow-md"
            onMouseDown={(e) => e.preventDefault()}
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="block w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                onClick={() => {
                  onChange(item.id, item.name);
                  setQ(item.name);
                  setOpen(false);
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {value ? (
        <p className="text-xs text-primary">Selected: {selectedName || value}</p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

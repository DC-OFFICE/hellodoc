import { useEffect, useRef, useState } from 'react';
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
  const listRef = useRef<HTMLDivElement>(null);
  const listShown = open && items.length > 0;

  // The list takes space in the form instead of covering the next fields; scroll it into view.
  useEffect(() => {
    if (listShown) listRef.current?.scrollIntoView({ block: 'nearest' });
  }, [listShown]);

  useEffect(() => {
    if (selectedName) setQ(selectedName);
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
      className="min-w-0"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Label>{label}</Label>
      <Input
        value={q}
        placeholder={`Search ${label.toLowerCase()}…`}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        autoComplete="off"
      />
      {value ? (
        <p className="mt-1 text-xs text-primary">Selected: {selectedName || value}</p>
      ) : null}
      {listShown ? (
        <div
          ref={listRef}
          className="mt-1 max-h-44 w-full overflow-auto rounded-md border bg-popover text-popover-foreground"
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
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
      {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

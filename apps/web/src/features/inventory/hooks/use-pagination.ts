import { useEffect, useMemo, useState } from 'react';

/**
 * Manages client-side pagination state (`limit`, `offset`) for a filtered array
 * and slices the visible page, resetting to page 1 if the current offset exceeds total.
 */
export function useClientPagination<T>(items: T[], defaultLimit = 10) {
  const [limit, setLimit] = useState(defaultLimit);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (offset >= items.length && offset !== 0) {
      setOffset(0);
    }
  }, [items.length, offset]);

  const pagedItems = useMemo(
    () => items.slice(offset, offset + limit),
    [items, offset, limit],
  );

  const onLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setOffset(0);
  };

  return {
    pagedItems,
    total: items.length,
    limit,
    offset,
    setOffset,
    onLimitChange,
  };
}

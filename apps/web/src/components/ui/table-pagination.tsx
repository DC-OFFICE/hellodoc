import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export interface TablePaginationProps {
  total: number;
  limit: number;
  offset: number;
  pageSizeOptions?: number[];
  onPageChange: (newOffset: number) => void;
  onLimitChange: (newLimit: number) => void;
  disabled?: boolean;
  className?: string;
}

function buildPageItems(currentPage: number, pageCount: number): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  const items: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(pageCount - 1, currentPage + 1);
  if (start > 2) items.push('ellipsis-left');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < pageCount - 1) items.push('ellipsis-right');
  items.push(pageCount);
  return items;
}

export function TablePagination({
  total,
  limit,
  offset,
  pageSizeOptions = [10, 20, 30, 50],
  onPageChange,
  onLimitChange,
  disabled = false,
  className,
}: TablePaginationProps) {
  const safeLimit = Math.max(1, limit);
  const safeOffset = Math.max(0, offset);
  const currentPage = Math.floor(safeOffset / safeLimit) + 1;
  const pageCount = Math.max(1, Math.ceil(total / safeLimit));

  const from = total === 0 ? 0 : safeOffset + 1;
  const to = Math.min(safeOffset + safeLimit, total);

  const canPrevious = safeOffset > 0 && !disabled;
  const canNext = safeOffset + safeLimit < total && !disabled;

  const goToPage = (page: number) => {
    if (disabled) return;
    const clamped = Math.max(1, Math.min(pageCount, page));
    const nextOffset = (clamped - 1) * safeLimit;
    if (nextOffset !== safeOffset) onPageChange(nextOffset);
  };

  const handleLimitChange = (value: string) => {
    const nextLimit = Number(value);
    if (!Number.isNaN(nextLimit) && nextLimit > 0) {
      onLimitChange(nextLimit);
    }
  };

  const pageItems = buildPageItems(currentPage, pageCount);

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-muted-foreground">Rows per page:</span>
        <Select
          value={String(safeLimit)}
          onValueChange={handleLimitChange}
          disabled={disabled}
        >
          <SelectTrigger className="h-8 w-20 bg-background text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizeOptions.map((size) => (
              <SelectItem key={size} value={String(size)} className="text-xs">
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-2 font-medium text-foreground">
          Showing {from}–{to} of {total}
        </span>
      </div>

      <Pagination className="mx-0 w-auto justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              aria-disabled={!canPrevious}
              tabIndex={canPrevious ? 0 : -1}
              className={cn(!canPrevious && 'pointer-events-none opacity-50')}
              onClick={(e) => {
                e.preventDefault();
                if (canPrevious) goToPage(currentPage - 1);
              }}
            />
          </PaginationItem>
          {pageItems.map((item) =>
            typeof item === 'number' ? (
              <PaginationItem key={item}>
                <PaginationLink
                  href="#"
                  isActive={item === currentPage}
                  className={cn(disabled && 'pointer-events-none opacity-50')}
                  onClick={(e) => {
                    e.preventDefault();
                    goToPage(item);
                  }}
                >
                  {item}
                </PaginationLink>
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationEllipsis />
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              href="#"
              aria-disabled={!canNext}
              tabIndex={canNext ? 0 : -1}
              className={cn(!canNext && 'pointer-events-none opacity-50')}
              onClick={(e) => {
                e.preventDefault();
                if (canNext) goToPage(currentPage + 1);
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}

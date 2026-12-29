import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Eye, ListOrdered, Pencil, XCircle } from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { DoctorAvatar } from '@/components/doctor-avatar';
import { Button } from '@/components/ui/button';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ConsultationSession } from '@/lib/clinic-types';
import {
  formatSessionDate,
  formatSessionDuration,
  formatSessionTime,
} from '../utils/session-formatters';
import { canModifySession } from '../utils/session-status';
import { SessionCancelDialog } from './SessionCancelDialog';
import { SessionStatusBadge } from './SessionStatusBadge';

export type SessionRow = ConsultationSession & {
  specialization?: string | null;
};

function SortIcon({ sorted }: { sorted: false | 'asc' | 'desc' }) {
  if (sorted === 'asc') return <ArrowUp className="size-3.5" />;
  if (sorted === 'desc') return <ArrowDown className="size-3.5" />;
  return <ArrowUpDown className="size-3.5 opacity-50" />;
}

export function SessionsDataTable({
  data,
  pageSize,
  pageIndex,
  onPageChange,
  onPageSizeChange,
  onCancel,
  onSelectSession,
}: {
  data: SessionRow[];
  pageSize: number;
  pageIndex: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onCancel: (sessionId: string, reason: string) => Promise<void>;
  onCreate?: () => void;
  onSelectSession?: (sessionId: string, edit?: boolean) => void;
}) {
  const navigate = useNavigate();
  const [sorting, setSorting] = useState<SortingState>([{ id: 'startAt', desc: false }]);
  const [cancelTarget, setCancelTarget] = useState<SessionRow | null>(null);

  const columns = useMemo<ColumnDef<SessionRow>[]>(
    () => [
      {
        accessorKey: 'doctorDisplayName',
        id: 'doctor',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:bg-transparent hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Doctor
            <SortIcon sorted={column.getIsSorted()} />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex min-w-[10rem] items-center gap-3">
            <DoctorAvatar
              doctorId={row.original.doctorId}
              displayName={row.original.doctorDisplayName ?? 'Doctor'}
              className="size-9 shrink-0"
            />
            <div className="min-w-0">
              <Link
                to={`/doctors/${row.original.doctorId}`}
                onClick={(e) => e.stopPropagation()}
                className="block truncate font-medium text-foreground hover:text-primary hover:underline"
              >
                {row.original.doctorDisplayName}
              </Link>
              {row.original.specialization ? (
                <p className="truncate text-xs text-muted-foreground">{row.original.specialization}</p>
              ) : null}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'localDate',
        id: 'date',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:bg-transparent hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Date
            <SortIcon sorted={column.getIsSorted()} />
          </Button>
        ),
        cell: ({ row }) => (
          <span>{formatSessionDate(row.original.localDate, row.original.timezone)}</span>
        ),
      },
      {
        accessorKey: 'startAt',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:bg-transparent hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Time
            <SortIcon sorted={column.getIsSorted()} />
          </Button>
        ),
        cell: ({ row }) => (
          <div>
            <p>
              {formatSessionTime(
                row.original.startAt,
                row.original.endAt,
                row.original.timezone,
              )}
            </p>
            <p className="text-[11px] text-muted-foreground">{row.original.timezone}</p>
          </div>
        ),
      },
      {
        id: 'duration',
        accessorFn: (row) =>
          new Date(row.endAt).getTime() - new Date(row.startAt).getTime(),
        header: () => (
          <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Duration
          </span>
        ),
        cell: ({ row }) => formatSessionDuration(row.original.startAt, row.original.endAt),
      },
      {
        accessorKey: 'capacity',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:bg-transparent hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Capacity
            <SortIcon sorted={column.getIsSorted()} />
          </Button>
        ),
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.capacity} patients</span>
        ),
      },
      {
        accessorKey: 'status',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:bg-transparent hover:text-foreground"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Status
            <SortIcon sorted={column.getIsSorted()} />
          </Button>
        ),
        cell: ({ row }) => <SessionStatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: () => (
          <div className="text-right text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Actions
          </div>
        ),
        enableSorting: false,
        cell: ({ row }) => {
          const session = row.original;
          const canModify = canModifySession(session.status, session.startAt);
          return (
            <div
              className="flex items-center justify-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <TableActionButton
                label="View details"
                className="rounded-full"
                onClick={() =>
                  onSelectSession
                    ? onSelectSession(session.id, false)
                    : navigate(`/sessions?detail=${session.id}`)
                }
              >
                <Eye className="size-3.5" />
              </TableActionButton>
              <TableActionButton
                label="Manage queue"
                className="rounded-full"
                onClick={() => navigate(`/sessions/${session.id}/queue`)}
              >
                <ListOrdered className="size-3.5" />
              </TableActionButton>
              <TableActionButton
                label="Edit session"
                className="rounded-full"
                disabled={!canModify}
                onClick={() =>
                  onSelectSession
                    ? onSelectSession(session.id, true)
                    : navigate(`/sessions?detail=${session.id}&edit=1`)
                }
              >
                <Pencil className="size-3.5" />
              </TableActionButton>
              <TableActionButton
                label="Cancel session"
                tone="destructive"
                className="rounded-full"
                disabled={!canModify}
                onClick={() => setCancelTarget(session)}
              >
                <XCircle className="size-3.5" />
              </TableActionButton>
            </div>
          );
        },
      },
    ],
    [navigate, onSelectSession],
  );

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      pagination: { pageIndex, pageSize },
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: false,
    onPaginationChange: (updater) => {
      const next =
        typeof updater === 'function'
          ? updater({ pageIndex, pageSize })
          : updater;
      if (next.pageIndex !== pageIndex) onPageChange(next.pageIndex + 1);
      if (next.pageSize !== pageSize) onPageSizeChange(next.pageSize);
    },
  });

  return (
    <div>
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((hg) => (
            <TableRow key={hg.id} className="border-white/50 bg-white/40 hover:bg-white/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.03]">
              {hg.headers.map((header) => (
                <TableHead key={header.id} className="h-10 py-2 first:pl-6 last:pr-6">
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow
              key={row.id}
              className="cursor-pointer border-white/50 transition-colors hover:bg-white/55 dark:border-white/10 dark:hover:bg-white/[0.05]"
              onClick={() => {
                if (onSelectSession) onSelectSession(row.original.id, false);
                else navigate(`/sessions?detail=${row.original.id}`);
              }}
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className="py-2.5 whitespace-normal first:pl-6 last:pr-6">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="border-t border-white/50 bg-white/30 px-4 py-3 dark:border-white/10 dark:bg-white/[0.02]">
        <TablePagination
          variant="compact"
          total={data.length}
          limit={pageSize}
          offset={pageIndex * pageSize}
          pageSizeOptions={[10, 20, 30, 50]}
          onPageChange={(newOffset) => onPageChange(Math.floor(newOffset / pageSize) + 1)}
          onLimitChange={onPageSizeChange}
        />
      </div>

      <SessionCancelDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        doctorName={cancelTarget?.doctorDisplayName ?? 'this doctor'}
        onConfirm={async (reason) => {
          if (!cancelTarget) return;
          await onCancel(cancelTarget.id, reason);
          setCancelTarget(null);
        }}
      />
    </div>
  );
}

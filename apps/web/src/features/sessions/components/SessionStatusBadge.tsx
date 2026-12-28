import { Badge } from '@/components/ui/badge';
import { sessionStatusLabel, sessionStatusTone } from '../utils/session-status';

export function SessionStatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={sessionStatusTone(status)} className="rounded-full px-2.5 py-0.5">
      {sessionStatusLabel(status)}
    </Badge>
  );
}

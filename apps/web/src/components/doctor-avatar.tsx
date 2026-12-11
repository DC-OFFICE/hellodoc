import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

const DOCTOR_AVATARS = [
  '/avatars/doctor-1.svg',
  '/avatars/doctor-2.svg',
  '/avatars/doctor-3.svg',
  '/avatars/doctor-4.svg',
  '/avatars/doctor-5.svg',
  '/avatars/doctor-6.svg',
] as const;

export function getDoctorAvatarSrc(doctorId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < doctorId.length; i += 1) {
    hash ^= doctorId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % DOCTOR_AVATARS.length;
  return DOCTOR_AVATARS[index]!;
}

export function getDoctorInitials(name: string): string {
  const cleaned = name
    .replace(/^(dr\.?|prof\.?)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return 'DR';
  if (cleaned.length === 1) return cleaned[0]!.slice(0, 2).toUpperCase();
  return `${cleaned[0]![0] ?? ''}${cleaned[1]![0] ?? ''}`.toUpperCase();
}

export function DoctorAvatar({
  doctorId,
  displayName,
  status,
  size = 'default',
  className,
  fallbackClassName,
}: {
  doctorId: string;
  displayName: string;
  status?: 'ACTIVE' | 'INACTIVE';
  size?: 'sm' | 'default' | 'lg' | 'xl';
  className?: string;
  fallbackClassName?: string;
}) {
  const avatarSize = size === 'xl' ? 'lg' : size;
  const initials = getDoctorInitials(displayName);

  return (
    <Avatar
      size={avatarSize}
      className={cn(
        size === 'xl' && 'data-[size=lg]:size-16 sm:data-[size=lg]:size-20',
        className,
      )}
    >
      <AvatarImage src={getDoctorAvatarSrc(doctorId)} alt={displayName} />
      <AvatarFallback
        className={cn(
          'bg-primary/10 font-semibold text-primary',
          size === 'xl' ? 'text-lg font-bold sm:text-xl' : 'text-xs',
          fallbackClassName,
        )}
      >
        {initials}
      </AvatarFallback>
      {status === 'ACTIVE' ? (
        <AvatarBadge
          className={cn(
            'bg-emerald-500',
            size === 'xl' && 'right-0.5 bottom-0.5 size-3.5 sm:size-4',
          )}
          aria-label="Active"
        />
      ) : null}
    </Avatar>
  );
}

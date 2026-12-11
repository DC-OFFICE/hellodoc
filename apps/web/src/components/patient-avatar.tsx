import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

const PATIENT_AVATARS = [
  '/avatars/patient-1.svg',
  '/avatars/patient-2.svg',
  '/avatars/patient-3.svg',
  '/avatars/patient-4.svg',
  '/avatars/patient-5.svg',
  '/avatars/patient-6.svg',
] as const;

export function getPatientAvatarSrc(patientId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < patientId.length; i += 1) {
    hash ^= patientId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = (hash >>> 0) % PATIENT_AVATARS.length;
  return PATIENT_AVATARS[index]!;
}

export function getPatientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PT';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function PatientAvatar({
  patientId,
  displayName,
  status,
  size = 'default',
  className,
  fallbackClassName,
}: {
  patientId: string;
  displayName: string;
  status?: string;
  size?: 'sm' | 'default' | 'lg' | 'xl';
  className?: string;
  fallbackClassName?: string;
}) {
  const avatarSize = size === 'xl' ? 'lg' : size;
  const initials = getPatientInitials(displayName);

  return (
    <Avatar
      size={avatarSize}
      className={cn(
        size === 'xl' && 'data-[size=lg]:size-14 sm:data-[size=lg]:size-16',
        className,
      )}
    >
      <AvatarImage src={getPatientAvatarSrc(patientId)} alt={displayName} />
      <AvatarFallback
        className={cn(
          'bg-primary/10 font-semibold text-primary',
          size === 'xl' ? 'text-base font-bold sm:text-lg' : 'text-xs',
          fallbackClassName,
        )}
      >
        {initials}
      </AvatarFallback>
      {status?.toUpperCase() === 'ACTIVE' ? (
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

import type { FamilyMember, Gender } from '../../shared/familyTypes';

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function GenderGlyph({ gender, className = 'w-4 h-4' }: { gender: Gender; className?: string }) {
  if (gender === 'male') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <circle cx="10" cy="14" r="5" />
        <path d="M19 5l-5.4 5.4" />
        <path d="M15 5h4v4" />
      </svg>
    );
  }
  if (gender === 'female') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="9" r="5" />
        <path d="M12 14v7" />
        <path d="M9 18h6" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 3 21 12 12 21 3 12" />
    </svg>
  );
}

export function formatGenderLabel(gender: Gender): string {
  if (gender === 'male') return 'Male';
  if (gender === 'female') return 'Female';
  return 'Other';
}

export function MemberAvatar({
  member,
  size = 'md',
}: {
  member: Pick<FamilyMember, 'name' | 'gender' | 'avatarColor'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-12 h-12 text-base'
        : 'w-10 h-10 text-sm';

  // Distinct geometry by gender without relying on color alone:
  // Male -> crisp rounded-square frame, Female -> circular frame, Other -> beveled octagon/diamond frame
  const shapeClass =
    member.gender === 'female'
      ? 'rounded-full border-[#22C55E]/50 bg-[#166534]/30 text-[#22C55E]'
      : member.gender === 'male'
        ? 'rounded-lg border-[#FF8C00]/50 bg-[#FF8C00]/15 text-[#FF8C00]'
        : 'rounded-xl border-[#A3A3A3]/40 bg-[#1D2820] text-[#F5F5F5]';

  return (
    <div
      className={`${sizeClass} ${shapeClass} border flex items-center justify-center font-display font-semibold shrink-0 select-none`}
      title={`${member.name} (${formatGenderLabel(member.gender)})`}
    >
      {getInitials(member.name)}
    </div>
  );
}

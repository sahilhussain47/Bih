export interface AvatarPreset {
  id: string;
  label: string;
  gradient: string;
  ring: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'preset:violet',
    label: 'Cyber Violet',
    gradient: 'from-[#8B5CF6] via-[#6366F1] to-[#38BDF8]',
    ring: 'border-[#8B5CF6]/70',
  },
  {
    id: 'preset:pink',
    label: 'Neon Pulse',
    gradient: 'from-[#EC4899] via-[#D946EF] to-[#8B5CF6]',
    ring: 'border-[#EC4899]/70',
  },
  {
    id: 'preset:cyan',
    label: 'Electric Flux',
    gradient: 'from-[#38BDF8] via-[#0EA5E9] to-[#6366F1]',
    ring: 'border-[#38BDF8]/70',
  },
  {
    id: 'preset:gold',
    label: 'Solar Crown',
    gradient: 'from-[#FACC15] via-[#F59E0B] to-[#EC4899]',
    ring: 'border-[#FACC15]/70',
  },
  {
    id: 'preset:emerald',
    label: 'Phantom Mint',
    gradient: 'from-[#10B981] via-[#14B8A6] to-[#38BDF8]',
    ring: 'border-[#10B981]/70',
  },
];

export function isPresetAvatar(value: string | null | undefined): boolean {
  if (!value) return false;
  return AVATAR_PRESETS.some((p) => p.id === value);
}

export function getPresetAvatar(value: string | null | undefined): AvatarPreset | undefined {
  if (!value) return undefined;
  return AVATAR_PRESETS.find((p) => p.id === value);
}

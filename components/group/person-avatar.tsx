import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { avatarColors, type AvatarColor } from '@/lib/schema/user';

/** Fill and initial colour per avatar colour (design/wichtelpost-web). */
export const avatarFills: Record<AvatarColor, string> = {
  gold: 'bg-gold text-ink',
  red: 'bg-primary text-white',
  green: 'bg-green text-white',
  rose: 'bg-[#f6a28f] text-ink',
  cream: 'bg-surface text-ink',
  ink: 'bg-ink text-surface',
};

/**
 * Initial on the person's colour, or without one on a colour picked from the member id, so a person keeps their colour
 * everywhere. Decorative: the name is next to it.
 */
export const avatarFillFor = (id: string, color?: AvatarColor) =>
  avatarFills[color ?? avatarColors[[...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % avatarColors.length]];

export const PersonAvatar = ({ id, name, color, className }: { id: string; name: string; color?: AvatarColor; className?: string }) => {
  return (
    <Avatar aria-hidden="true" className={className}>
      <AvatarFallback className={avatarFillFor(id, color)}>{name.trim().slice(0, 1).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
};

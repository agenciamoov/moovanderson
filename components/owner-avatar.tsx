import Image from 'next/image';
import { parseOwners } from '@/lib/owners';

const PHOTOS: Record<string, string> = {
  Edna: '/team/edna.png',
  Guilherme: '/team/guilherme.png',
};

function SingleAvatar({ name, size }: { name: string; size: number }) {
  const src = PHOTOS[name];

  if (src) {
    return (
      <Image
        src={src}
        alt={`Responsável: ${name}`}
        title={name}
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover ring-2 ring-card"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      title={name}
      aria-label={`Responsável: ${name}`}
      className="flex shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-card"
      style={{ width: size, height: size }}
    >
      {name.trim().slice(0, 2).toUpperCase()}
    </span>
  );
}

export function OwnerAvatar({ owner, size = 24 }: { owner: string; size?: number }) {
  const names = parseOwners(owner);
  if (names.length === 0) return <SingleAvatar name="?" size={size} />;

  return (
    <span className="flex items-center -space-x-2" title={names.join(', ')}>
      {names.map((name) => (
        <SingleAvatar key={name} name={name} size={size} />
      ))}
    </span>
  );
}

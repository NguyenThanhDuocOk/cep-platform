export function MemberAvatar({ name, email }: { name: string | null; email: string }) {
  const words = name?.trim().split(/\s+/) ?? [email.split('@')[0]];
  const parts = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  const segmenter = new Intl.Segmenter();
  const initials = parts.map(part => segmenter.segment(part).containing(0)?.segment ?? '').join('').toUpperCase();
  return <span className="portal-avatar" aria-hidden="true">{initials}</span>;
}

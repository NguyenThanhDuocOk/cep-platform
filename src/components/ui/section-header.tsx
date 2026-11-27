import type { ReactNode } from 'react';

export function SectionHeader({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><h2>{title}</h2>{intro && <p>{intro}</p>}</div>{action}</div>;
}

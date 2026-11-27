import type { ComponentProps } from 'react';

type Variant = 'primary' | 'outline';

export function Button({ variant = 'primary', className, type = 'button', ...props }: ComponentProps<'button'> & { variant?: Variant }) {
  return <button data-slot="button" type={type} className={['button', `button-${variant}`, className].filter(Boolean).join(' ')} {...props} />;
}

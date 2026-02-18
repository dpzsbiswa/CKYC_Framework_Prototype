import { cn } from '@/lib/utils';

interface MaskedTextProps {
  value: string;
  className?: string;
}

export function MaskedText({ value, className }: MaskedTextProps) {
  return (
    <span className={cn('masked-text text-muted-foreground', className)}>
      {value}
    </span>
  );
}

import { cn } from '@/lib/utils'

interface Props {
  className?: string
  variant?: 'sm' | 'md' | 'lg' | 'card' | 'text'
}

export default function Skeleton({ className, variant = 'md' }: Props) {
  const base = 'bg-gradient-to-r from-earthbrown-100 via-earthbrown-50 to-earthbrown-100 bg-[length:200%_100%] animate-shimmer rounded-lg'

  const variants: Record<string, string> = {
    sm: 'h-4 w-24',
    md: 'h-8 w-48',
    lg: 'h-12 w-64',
    card: 'aspect-[4/3] w-full rounded-2xl',
    text: 'h-4 w-full',
  }

  return <div className={cn(base, variants[variant], className)} />
}

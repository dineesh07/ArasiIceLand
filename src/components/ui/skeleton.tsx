import React from 'react';
import { cn } from '@/lib/utils';

export function ShimmerBlock({ className }: { className?: string }) {
  return <div className={cn('shimmer-box rounded-xl', className)} />;
}

export function ShimmerCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <ShimmerBlock className="h-3.5 w-28" />
        <ShimmerBlock className="h-7 w-7 rounded-lg" />
      </div>
      <ShimmerBlock className="h-7 w-24" />
      <ShimmerBlock className="h-3 w-36" />
    </div>
  );
}

export function ShimmerListCards({
  count = 4,
  colsClass = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
}: {
  count?: number;
  colsClass?: string;
}) {
  return (
    <div className={cn('grid gap-3', colsClass)}>
      {Array.from({ length: count }).map((_, i) => (
        <ShimmerCard key={i} />
      ))}
    </div>
  );
}

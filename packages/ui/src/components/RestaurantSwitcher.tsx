import { Building2, ChevronDown } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface RestaurantOption {
  id: string;
  name: string;
  location?: string;
}

export interface RestaurantSwitcherProps {
  restaurants: RestaurantOption[];
  selectedId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function RestaurantSwitcher({
  restaurants,
  selectedId,
  onChange,
  className,
}: RestaurantSwitcherProps) {
  return (
    <div className={cn('relative inline-flex items-center', className)}>
      <Building2 className="pointer-events-none absolute left-2.5 h-4 w-4 text-primary" aria-hidden="true" />
      <select
        aria-label="Switch restaurant workspace"
        value={selectedId}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 cursor-pointer appearance-none rounded-lg border bg-card pl-8 pr-8 text-xs font-semibold text-foreground shadow-subtle transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
      >
        {restaurants.map((r) => (
          <option key={r.id} value={r.id} className="bg-card text-foreground">
            {r.name}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

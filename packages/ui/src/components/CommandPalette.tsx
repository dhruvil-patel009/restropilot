import * as React from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  icon?: React.ReactNode;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}

export function CommandPalette({ open, onClose, items }: CommandPaletteProps) {
  const [query, setQuery] = React.useState('');
  const [highlightIndex, setHighlightIndex] = React.useState(0);

  const normalized = query.trim().toLowerCase();
  const filtered = React.useMemo(
    () =>
      items.filter(
        (item) =>
          item.label.toLowerCase().includes(normalized) ||
          item.group.toLowerCase().includes(normalized)
      ),
    [items, normalized]
  );

  React.useEffect(() => {
    setHighlightIndex(0);
  }, [normalized, open]);

  React.useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setHighlightIndex((idx) => (filtered.length > 0 ? (idx + 1) % filtered.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setHighlightIndex((idx) =>
          filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
        );
      } else if (event.key === 'Enter' && filtered[highlightIndex]) {
        event.preventDefault();
        filtered[highlightIndex]!.onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, filtered, highlightIndex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-16 backdrop-blur-sm sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="animate-orbit-enter w-full max-w-xl overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-elevated">
        <div className="flex items-center gap-2.5 border-b px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workspace modules, tables, orders, or actions..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted-foreground">
              No matching Orbit OS commands found.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === highlightIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'bg-primary/12 text-foreground'
                        : 'text-foreground/90 hover:bg-muted/60'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {item.icon ? (
                        <span className={cn('shrink-0', active ? 'text-primary' : 'text-muted-foreground')}>
                          {item.icon}
                        </span>
                      ) : null}
                      <span className="truncate font-semibold">{item.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {item.group}
                      </span>
                      {item.shortcut ? (
                        <kbd className="rounded border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {item.shortcut}
                        </kbd>
                      ) : active ? (
                        <CornerDownLeft className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
          <span>Use ↑ ↓ to navigate · Enter to jump</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}

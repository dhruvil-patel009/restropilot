import * as React from 'react';
import { Monitor, Moon, Palette, Sun } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { Button } from './Button';
import { useTheme, type Theme } from './ThemeProvider';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="gap-1.5 rounded-lg"
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
    </Button>
  );
}

export function ThemePresetSwitcher({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Open theme studio switcher"
        className="gap-1.5 rounded-lg"
      >
        <Palette className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span className="hidden md:inline">Theme</span>
      </Button>

      {open ? (
        <div
          role="dialog"
          aria-label="Orbit OS Theme Studio"
          className="animate-orbit-enter absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border bg-card p-3.5 text-card-foreground shadow-elevated"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Color Mode
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border bg-muted/40 p-1">
            {(
              [
                { id: 'light', label: 'Light', Icon: Sun },
                { id: 'dark', label: 'Dark', Icon: Moon },
                { id: 'system', label: 'System', Icon: Monitor },
              ] as Array<{ id: Theme; label: string; Icon: typeof Sun }>
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTheme(id);
                  setOpen(false);
                }}
                className={cn(
                  'inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition-colors',
                  theme === id
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

import * as React from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '../Button';

export interface ImageUploadProps {
  label: string;
  hint: string;
  previewUrl: string | null;
  maxSizeBytes: number;
  accept?: string;
  disabled?: boolean;
  uploading?: boolean;
  onSelectFile: (file: File) => void;
  onRemove?: () => void;
}

export function ImageUpload({
  label,
  hint,
  previewUrl,
  maxSizeBytes,
  accept = 'image/jpeg,image/png,image/webp',
  disabled = false,
  uploading = false,
  onSelectFile,
  onRemove,
}: ImageUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > maxSizeBytes) {
      const mb = (maxSizeBytes / (1024 * 1024)).toFixed(0);
      setError(`File exceeds maximum size of ${mb} MB.`);
      return;
    }

    onSelectFile(file);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <div className="flex flex-col gap-3 rounded-xl border bg-background p-4 sm:flex-row sm:items-center">
        <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-card">
          {previewUrl ? (
            <img src={previewUrl} alt={label} className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
        <div className="flex-1 space-y-2">
          <p className="text-xs text-muted-foreground">{hint}</p>
          {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              onChange={handleChange}
              className="hidden"
              aria-label={label}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? 'Uploading...' : previewUrl ? 'Replace Image' : 'Upload Image'}
            </Button>
            {previewUrl && onRemove ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={disabled || uploading}
                onClick={onRemove}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                <span>Remove</span>
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  presets?: readonly string[];
}

const DEFAULT_COLOR_PRESETS = ['#16A34A', '#082C24', '#0EA5E9', '#D97706', '#DC2626', '#7C3AED'];

export function ColorPicker({
  label,
  value,
  onChange,
  presets = DEFAULT_COLOR_PRESETS,
}: ColorPickerProps) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-foreground">{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded border bg-card p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-28 rounded-md border bg-background px-2.5 font-mono text-xs"
          aria-label={`${label} hex`}
        />
        <div className="flex gap-1.5">
          {presets.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              title={hex}
              aria-label={`Select color ${hex}`}
              className="h-6 w-6 rounded-full border shadow-subtle"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export interface BrandingPreviewProps {
  restaurantName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  coverUrl: string | null;
}

export function BrandingPreview({
  restaurantName,
  tagline,
  primaryColor,
  accentColor,
  logoUrl,
  coverUrl,
}: BrandingPreviewProps) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-subtle">
      <div
        className="relative h-28 w-full bg-emeraldDeep"
        style={
          coverUrl
            ? { backgroundImage: `url(${coverUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
            : { background: `linear-gradient(135deg, #082C24, ${primaryColor})` }
        }
      >
        <div className="absolute inset-0 bg-black/30" />
        <span className="absolute right-3 top-3 rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold text-white">
          Customer Menu Preview
        </span>
      </div>
      <div className="p-4">
        <div className="-mt-10 flex items-end gap-3">
          <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-card bg-card shadow-subtle">
            {logoUrl ? (
              <img src={logoUrl} alt={restaurantName} className="h-full w-full object-cover" />
            ) : (
              <span className="font-heading text-base font-bold" style={{ color: primaryColor }}>
                {restaurantName.slice(0, 2).toUpperCase() || 'RP'}
              </span>
            )}
          </div>
          <div className="pb-0.5">
            <p className="font-heading text-base font-bold text-foreground">{restaurantName}</p>
            <p className="text-xs text-muted-foreground">{tagline || 'Scan. Order. Serve. Pay.'}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold text-white"
            style={{ backgroundColor: primaryColor }}
          >
            Starters
          </span>
          <span
            className="rounded-full border px-3 py-1 text-xs font-semibold"
            style={{ borderColor: accentColor }}
          >
            Main Course
          </span>
        </div>
      </div>
    </div>
  );
}

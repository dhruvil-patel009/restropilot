import * as React from 'react';
import { ArrowLeft, ArrowRight, Crown, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { Button } from '../Button';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface MenuImageDraft {
  id?: string;
  storagePath: string;
  signedUrl: string | null;
  isPrimary: boolean;
  sortOrder: number;
  altText: string | null;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | null;
  fileSizeBytes: number | null;
}

export interface MenuImageGalleryUploaderProps {
  images: MenuImageDraft[];
  maxImages?: number;
  maxSizeBytes?: number;
  disabled?: boolean;
  onUploadFile: (
    file: File,
    onProgress: (percent: number) => void
  ) => Promise<{
    storagePath: string;
    signedUrl: string | null;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    fileSizeBytes: number;
  }>;
  onChange: (nextImages: MenuImageDraft[]) => void;
  onRemoveImage?: (image: MenuImageDraft) => void;
}

export function MenuImageGalleryUploader({
  images,
  maxImages = 6,
  maxSizeBytes = 5 * 1024 * 1024,
  disabled = false,
  onUploadFile,
  onChange,
  onRemoveImage,
}: MenuImageGalleryUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploadingCount, setUploadingCount] = React.useState(0);
  const [progress, setProgress] = React.useState<number>(0);
  const [error, setError] = React.useState<string | null>(null);
  const [dragActive, setDragActive] = React.useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    setError(null);

    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      setError(`You can attach up to ${maxImages} images per dish.`);
      return;
    }

    const candidates = Array.from(fileList).slice(0, remainingSlots);
    const nextList = [...images];

    for (const file of candidates) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
        setError('Only JPEG, PNG, and WebP images are supported.');
        continue;
      }
      if (file.size <= 0 || file.size > maxSizeBytes) {
        const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(0);
        setError(`Image must be ${maxMb} MB or smaller.`);
        continue;
      }

      setUploadingCount((c) => c + 1);
      setProgress(10);
      try {
        const uploaded = await onUploadFile(file, (pct) => setProgress(pct));
        nextList.push({
          storagePath: uploaded.storagePath,
          signedUrl: uploaded.signedUrl,
          isPrimary: nextList.length === 0,
          sortOrder: nextList.length,
          altText: file.name.replace(/\.[^.]+$/, ''),
          mimeType: uploaded.mimeType,
          fileSizeBytes: uploaded.fileSizeBytes,
        });
        onChange(
          nextList.map((img, idx) => ({
            ...img,
            sortOrder: idx,
            isPrimary: nextList.some((x) => x.isPrimary) ? img.isPrimary : idx === 0,
          }))
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to upload food image.');
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
        setProgress(0);
      }
    }
  };

  const setPrimary = (targetIndex: number) => {
    onChange(
      images.map((img, idx) => ({
        ...img,
        isPrimary: idx === targetIndex,
      }))
    );
  };

  const moveImage = (fromIdx: number, delta: -1 | 1) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= images.length) return;
    const copy = [...images];
    const [moved] = copy.splice(fromIdx, 1);
    if (!moved) return;
    copy.splice(toIdx, 0, moved);
    onChange(copy.map((img, idx) => ({ ...img, sortOrder: idx })));
  };

  const removeAt = (idx: number) => {
    const target = images[idx];
    if (!target) return;
    const remaining = images.filter((_, i) => i !== idx);
    const normalized = remaining.map((img, i) => ({
      ...img,
      sortOrder: i,
      isPrimary: remaining.some((x) => x.isPrimary) ? img.isPrimary : i === 0,
    }));
    onChange(normalized);
    onRemoveImage?.(target);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors',
          dragActive
            ? 'border-primary bg-primary/5'
            : 'border-border bg-[#FDFBF7] dark:bg-card/40',
          disabled && 'opacity-60'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || uploadingCount > 0}
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
          aria-label="Upload dish images"
        />
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-emeraldDeep/10 text-emeraldDeep dark:bg-primary/20 dark:text-primary-accent">
          <UploadCloud className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-foreground">
          Drop dish photos here, or browse files
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          JPEG, PNG, or WebP · Max {(maxSizeBytes / (1024 * 1024)).toFixed(0)} MB each · Up to {maxImages} photos
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || uploadingCount > 0 || images.length >= maxImages}
          onClick={() => inputRef.current?.click()}
          className="mt-3"
        >
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          <span>{uploadingCount > 0 ? `Uploading (${progress}%)...` : 'Select Dish Images'}</span>
        </Button>

        {uploadingCount > 0 ? (
          <div className="mt-3 w-full max-w-xs space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.max(8, progress)}%` }}
              />
            </div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Uploading securely to restaurant-assets... {progress}%
            </p>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {images.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {images.map((img, idx) => (
            <div
              key={`${img.storagePath}-${idx}`}
              className={cn(
                'group relative overflow-hidden rounded-xl border bg-card shadow-subtle',
                img.isPrimary && 'ring-2 ring-primary'
              )}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                {img.signedUrl ? (
                  <img
                    src={img.signedUrl}
                    alt={img.altText ?? 'Menu item photo'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                    Signed preview pending
                  </div>
                )}
              </div>

              {img.isPrimary ? (
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emeraldDeep/90 px-2 py-0.5 text-[10px] font-bold text-amber-300 shadow">
                  <Crown className="h-3 w-3" aria-hidden="true" />
                  Primary
                </span>
              ) : null}

              <div className="flex items-center justify-between gap-1 border-t bg-card p-2">
                <button
                  type="button"
                  disabled={disabled || img.isPrimary}
                  onClick={() => setPrimary(idx)}
                  className={cn(
                    'rounded px-2 py-1 text-[11px] font-semibold transition-colors',
                    img.isPrimary
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  {img.isPrimary ? 'Primary Photo' : 'Set Primary'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={disabled || idx === 0}
                    onClick={() => moveImage(idx, -1)}
                    aria-label="Move image left"
                    className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || idx === images.length - 1}
                    onClick={() => moveImage(idx, 1)}
                    aria-label="Move image right"
                    className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => removeAt(idx)}
                    aria-label="Remove image"
                    className="rounded p-1 text-destructive hover:bg-destructive/10 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

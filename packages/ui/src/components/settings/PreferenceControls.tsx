import { Button } from '../Button';
import { ConfirmDialog } from '../ConfirmDialog';

export interface PreferenceToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function PreferenceToggle({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: PreferenceToggleProps) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border bg-background p-3.5">
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 accent-primary"
      />
    </label>
  );
}

export interface SaveChangesBarProps {
  dirty: boolean;
  saving?: boolean;
  onSave: () => void;
  onReset?: () => void;
  disabled?: boolean;
}

export function SaveChangesBar({
  dirty,
  saving = false,
  onSave,
  onReset,
  disabled = false,
}: SaveChangesBarProps) {
  if (!dirty) return null;

  return (
    <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5 shadow-elevated">
      <p className="text-xs font-semibold text-foreground">You have unsaved configuration changes.</p>
      <div className="flex items-center gap-2">
        {onReset ? (
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onReset}>
            Discard
          </Button>
        ) : null}
        <Button type="button" size="sm" disabled={saving || disabled} onClick={onSave}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}

export interface UnsavedChangesDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirmLeave: () => void;
}

export function UnsavedChangesDialog({
  open,
  onCancel,
  onConfirmLeave,
}: UnsavedChangesDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onCancel}
      onConfirm={onConfirmLeave}
      title="Unsaved changes"
      description="You have unsaved edits on this screen. Leave without saving?"
      confirmLabel="Leave anyway"
      cancelLabel="Stay"
      destructive
    />
  );
}

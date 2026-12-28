import * as React from 'react';
import {
  Input,
  SelectControl as UiSelectControl,
  type SelectControlProps,
} from '@restropilot/ui';

export interface LabeledInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function LabeledInput({
  label,
  hint,
  id,
  className,
  ...props
}: LabeledInputProps) {
  const autoId = React.useId();
  const inputId = id ?? autoId;

  return (
    <div className="space-y-1">
      <label
        htmlFor={inputId}
        className="block text-xs font-semibold text-foreground"
      >
        {label}
      </label>
      <Input id={inputId} className={className} {...props} />
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export interface InventorySelectControlProps
  extends Omit<SelectControlProps, 'onChange'> {
  onChange: (value: string) => void;
}

export function SelectControl({
  onChange,
  ...props
}: InventorySelectControlProps) {
  return (
    <UiSelectControl
      {...props}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

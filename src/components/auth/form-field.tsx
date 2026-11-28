import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FormFieldProps = React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
};

/** A labelled input with its error wired up for screen readers. */
export function FormField({ label, name, error, hint, id, ...inputProps }: FormFieldProps) {
  const inputId = id ?? `field-${name}`;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
      </Label>
      <Input
        id={inputId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-12 rounded-xl bg-white px-4 text-[15px] focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/10 aria-invalid:border-destructive"
        {...inputProps}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

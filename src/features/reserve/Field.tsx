import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

type FieldProps = ComponentPropsWithoutRef<"input"> & {
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
  readonly className?: string;
};

/** The look of a form control: shared with the one textarea. */
export const fieldControl = cn(
  "w-full rounded-none border-0 border-b border-hairline-strong bg-transparent py-3 text-lg text-fg",
  "placeholder:text-fg-subtle transition-colors duration-500 ease-out-expo",
  "hover:border-fg-subtle focus:border-fg focus:outline-none focus-visible:outline-none",
  "aria-invalid:border-accent",
);

/**
 * A labelled input on a single hairline. The hint and the error are tied
 * to the control with aria-describedby, and aria-invalid marks the error.
 */
export function Field({ name, label, hint, error, className, ...props }: FieldProps) {
  const id = `field-${name}`;
  const described = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="label-mono text-fg-muted">
        {label}
      </label>
      <input
        {...props}
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        className={fieldControl}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className="label-mono text-fg-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="label-mono text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

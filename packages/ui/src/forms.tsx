import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "cn";

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Visually hide the label (it stays available to screen readers). */
  hideLabel?: boolean;
  containerClassName?: string;
}

const CONTROL =
  "w-full rounded-md border bg-surface px-3 text-sm text-ink placeholder:text-ink-3 transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-3";

function Shell({
  id,
  label,
  hint,
  error,
  hideLabel,
  containerClassName,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", containerClassName)}>
      <label
        htmlFor={id}
        className={cn(
          "text-[13px] font-medium text-ink",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-ink-3">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-err`}
          role="alert"
          className="text-xs font-medium text-danger-text"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, hint: ReactNode, error: ReactNode) =>
  error ? `${id}-err` : hint ? `${id}-hint` : undefined;

export function Input({
  label,
  hint,
  error,
  hideLabel,
  containerClassName,
  className,
  id: idProp,
  ...rest
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <Shell
      id={id}
      label={label}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      containerClassName={containerClassName}
    >
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(
          CONTROL,
          "h-10",
          error ? "border-danger" : "border-line-strong",
          className,
        )}
        {...rest}
      />
    </Shell>
  );
}

export function Textarea({
  label,
  hint,
  error,
  hideLabel,
  containerClassName,
  className,
  id: idProp,
  rows = 4,
  ...rest
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <Shell
      id={id}
      label={label}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      containerClassName={containerClassName}
    >
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(
          CONTROL,
          "py-2 leading-relaxed",
          error ? "border-danger" : "border-line-strong",
          className,
        )}
        {...rest}
      />
    </Shell>
  );
}

export function Select({
  label,
  hint,
  error,
  hideLabel,
  containerClassName,
  className,
  id: idProp,
  children,
  ...rest
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <Shell
      id={id}
      label={label}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      containerClassName={containerClassName}
    >
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(
          CONTROL,
          "h-10 pr-8",
          error ? "border-danger" : "border-line-strong",
          className,
        )}
        {...rest}
      >
        {children}
      </select>
    </Shell>
  );
}

export function Checkbox({
  label,
  hint,
  className,
  id: idProp,
  ...rest
}: { label: ReactNode; hint?: ReactNode } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
>) {
  const auto = useId();
  const id = idProp ?? auto;
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong accent-brand"
        {...rest}
      />
      <label htmlFor={id} className="text-sm text-ink">
        {label}
        {hint ? <span className="block text-xs text-ink-3">{hint}</span> : null}
      </label>
    </div>
  );
}

/** Groups related controls under a visible legend. */
export function Fieldset({
  legend,
  children,
  className,
}: {
  legend: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset
      className={cn("min-w-0 rounded-md border border-line p-4", className)}
    >
      <legend className="px-1.5 text-[13px] font-medium text-ink">
        {legend}
      </legend>
      <div className="flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

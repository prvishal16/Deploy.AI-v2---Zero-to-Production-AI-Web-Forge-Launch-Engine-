import { useId } from "react";

const control =
  "w-full border-2 border-navy bg-paper px-3 py-2.5 text-sm text-navy placeholder:text-navy/45 aria-invalid:border-danger aria-invalid:bg-danger-soft/40 disabled:cursor-not-allowed disabled:bg-mist disabled:opacity-70";

function FieldShell({ id, label, hint, error, className, children }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-navy">
          {label}
        </label>
      )}
      {children(describedBy)}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-navy/65">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ label, hint, error, id, className = "", ...props }) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} className={className}>
      {(describedBy) => (
        <input
          id={inputId}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={control}
          {...props}
        />
      )}
    </FieldShell>
  );
}

export function TextArea({ label, hint, error, id, className = "", rows = 4, ...props }) {
  const autoId = useId();
  const textAreaId = id || autoId;
  return (
    <FieldShell id={textAreaId} label={label} hint={hint} error={error} className={className}>
      {(describedBy) => (
        <textarea
          id={textAreaId}
          rows={rows}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`${control} resize-y leading-relaxed`}
          {...props}
        />
      )}
    </FieldShell>
  );
}

export function Select({ label, hint, error, id, className = "", children, ...props }) {
  const autoId = useId();
  const selectId = id || autoId;
  return (
    <FieldShell id={selectId} label={label} hint={hint} error={error} className={className}>
      {(describedBy) => (
        <select
          id={selectId}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`${control} appearance-none bg-[length:12px] bg-[right_0.75rem_center] bg-no-repeat pr-9`}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%2310164f' stroke-width='2'/%3E%3C/svg%3E\")",
          }}
          {...props}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
}

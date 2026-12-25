export default function EmptyState({ icon, title, description, action, secondaryAction, className = "" }) {
  return (
    <div className={`border-2 border-navy bg-paper p-7 text-center shadow-block sm:p-10 ${className}`}>
      {icon && (
        <div
          className="mx-auto grid h-12 w-12 place-items-center border-2 border-navy bg-signal text-navy"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h2 className="mt-4 text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h2>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-navy/70">{description}</p>
      )}
      {(action || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

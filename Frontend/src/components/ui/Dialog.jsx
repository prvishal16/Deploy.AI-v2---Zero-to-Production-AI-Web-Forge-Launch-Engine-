import { useEffect, useId, useRef } from "react";
import { FaTimes } from "react-icons/fa";

export default function Dialog({ open, onClose, title, description, children, footer, size = "md" }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const handleCancel = (event) => {
      event.preventDefault();
      onClose?.();
    };
    const handleBackdrop = (event) => {
      if (event.target === dialog) onClose?.();
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("click", handleBackdrop);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("click", handleBackdrop);
    };
  }, [onClose]);

  const maxWidth = size === "lg" ? "max-w-3xl" : size === "sm" ? "max-w-md" : "max-w-xl";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      className={`m-auto w-[min(94vw,100%)] ${maxWidth} animate-pop border-2 border-navy bg-paper p-0 text-navy shadow-block-lg backdrop:bg-navy/70`}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-start justify-between gap-4 border-b-2 border-navy px-5 py-4">
          <div>
            {title && (
              <h2 id={titleId} className="text-lg font-extrabold tracking-tight">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-navy/70">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 border-2 border-transparent p-1.5 transition-colors hover:border-navy hover:bg-mist"
            aria-label="Close dialog"
          >
            <FaTimes size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-navy bg-mist px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}

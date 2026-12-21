import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

/** Asks before something that can't be undone. The safe choice has the focus. */
export default function ConfirmDialog({
  title,
  action,
  keep,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  action: string;
  keep: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();
  // A layout effect closes it while it is still on the page, so the focus goes
  // back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="confirm"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <div id={bodyId} className="confirm-body">
        {children}
      </div>
      <div className="confirm-actions">
        <button type="button" className="btn secondary" onClick={onClose}>
          {keep}
        </button>
        <button type="button" className="btn danger" onClick={onConfirm}>
          {action}
        </button>
      </div>
    </dialog>
  );
}

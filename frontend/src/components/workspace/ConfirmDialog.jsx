
import { useEffect } from "react";
import {
  X,
  AlertTriangle,
  Trash2,
} from "lucide-react";
import "./ConfirmDialog.css";

export default function ConfirmDialog({
  open,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmText = "Confirm",
  cancelText = "Cancel",
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;

    const handleEscape = (event) => {
      if (event.key === "Escape" && !loading) {
        onCancel?.();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="confirm-dialog-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !loading
        ) {
          onCancel?.();
        }
      }}
    >
      <section
        className="confirm-dialog-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
      >
        <header className="confirm-dialog-header">
          <div className="confirm-dialog-icon">
            <AlertTriangle size={21} />
          </div>

          <button
            type="button"
            className="confirm-dialog-close"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </header>

        <div className="confirm-dialog-body">
          <h2 id="confirm-dialog-title">{title}</h2>

          <p id="confirm-dialog-message">
            {message}
          </p>
        </div>

        <footer className="confirm-dialog-footer">
          <button
            type="button"
            className="confirm-dialog-cancel"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelText}
          </button>

          <button
            type="button"
            className="confirm-dialog-confirm"
            onClick={onConfirm}
            disabled={loading}
          >
            <Trash2 size={15} />
            {loading ? "Please wait..." : confirmText}
          </button>
        </footer>
      </section>
    </div>
  );
}

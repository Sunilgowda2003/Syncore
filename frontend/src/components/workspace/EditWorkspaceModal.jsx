
import { useEffect, useState } from "react";
import {
  X,
  Pencil,
  Camera,
  Trash2,
  Users,
} from "lucide-react";
import "./EditWorkspaceModal.css";

export default function EditWorkspaceModal({
  open,
  groupName = "",
  groupDescription = "",
  photoUrl = "",
  hasGroupPhoto = false,
  loading = false,
  photoLoading = false,
  error = "",
  onClose,
  onSave,
  onChangePhoto,
  onRemovePhoto,
  photoInputRef,
  onPhotoChange,
}) {
  const [name, setName] = useState(groupName);
  const [description, setDescription] = useState(groupDescription);

  useEffect(() => {
    if (open) {
      setName(groupName);
      setDescription(groupDescription);
    }
  }, [open, groupName, groupDescription]);

  useEffect(() => {
    if (!open) return;

    const handleEscape = (event) => {
      if (event.key === "Escape" && !loading && !photoLoading) {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, loading, photoLoading, onClose]);

  if (!open) return null;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!name.trim()) return;

    onSave?.({
      name: name.trim(),
      description: description.trim(),
    });
  };

  return (
    <div
      className="edit-workspace-overlay"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !loading &&
          !photoLoading
        ) {
          onClose?.();
        }
      }}
    >
      <section
        className="edit-workspace-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-workspace-title"
      >
        <header className="edit-workspace-header">
          <div className="edit-workspace-heading">
            <div className="edit-workspace-heading-icon">
              <Pencil size={20} />
            </div>

            <div>
              <h2 id="edit-workspace-title">
                Edit group details
              </h2>
              <p>Update your group information</p>
            </div>
          </div>

          <button
            type="button"
            className="edit-workspace-close"
            onClick={onClose}
            disabled={loading || photoLoading}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="edit-workspace-body">

            {/* GROUP PHOTO */}

            <label>Group photo</label>

            <div className="edit-workspace-photo-section">
              <div className="edit-workspace-photo-preview">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Group profile"
                  />
                ) : (
                  <Users size={34} />
                )}
              </div>

              <div className="edit-workspace-photo-actions">
                <button
                  type="button"
                  className="edit-workspace-photo-change"
                  onClick={onChangePhoto}
                  disabled={photoLoading || loading}
                >
                  <Camera size={16} />
                  {photoLoading ? "Updating..." : "Change photo"}
                </button>

                {hasGroupPhoto && (
                  <button
                    type="button"
                    className="edit-workspace-photo-remove"
                    onClick={onRemovePhoto}
                    disabled={photoLoading || loading}
                  >
                    <Trash2 size={16} />
                    Remove photo
                  </button>
                )}
              </div>
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={onPhotoChange}
            />

            {/* GROUP NAME */}

            <label htmlFor="edit-group-name">
              Group name
            </label>

            <input
              id="edit-group-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter group name"
              maxLength={100}
              required
              disabled={loading || photoLoading}
            />

            {/* GROUP DESCRIPTION */}

            <label htmlFor="edit-group-description">
              Description
            </label>

            <textarea
              id="edit-group-description"
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              placeholder="Describe your group..."
              rows={4}
              maxLength={500}
              disabled={loading || photoLoading}
            />

            <div className="edit-workspace-character-count">
              {description.length}/500
            </div>

            {error && (
              <p className="edit-workspace-error">
                {error}
              </p>
            )}
          </div>

          <footer className="edit-workspace-footer">
            <button
              type="button"
              className="edit-workspace-cancel"
              onClick={onClose}
              disabled={loading || photoLoading}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="edit-workspace-save"
              disabled={loading || photoLoading || !name.trim()}
            >
              {loading ? "Saving..." : "Save changes"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

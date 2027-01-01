
import { useEffect, useState } from "react";
import { X, Users, Search, UserPlus } from "lucide-react";

export default function InviteMembersModal({
  open,
  users = [],
  selectedUserIds = [],
  loading = false,
  submitting = false,
  error = "",
  success = "",
  onToggleUser,
  onSubmit,
  onClose,
}) {
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) setSearch("");
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose]);

  if (!open) return null;

  const filteredUsers = users.filter((user) => {
    const query = search.toLowerCase();

    return (
      (user.username || "").toLowerCase().includes(query) ||
      (user.email || "").toLowerCase().includes(query)
    );
  });

  return (
    <div
      className="invite-members-overlay"
      onClick={onClose}
    >
      <div
        className="invite-members-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="invite-members-header">
          <div className="invite-members-title">
            <div className="invite-members-icon">
              <Users size={21} />
            </div>

            <div>
              <h2>Invite Members</h2>
              <p>Add people to your group conversation</p>
            </div>
          </div>

          <button
            type="button"
            className="invite-members-close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </div>

        <div className="invite-members-search">
          <Search size={17} />

          <input
            type="text"
            placeholder="Search people..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="invite-members-summary">
          <span>Available people</span>
          <strong>{filteredUsers.length}</strong>
        </div>

        <div className="invite-members-list">
          {loading ? (
            <p className="invite-members-state">
              Loading people...
            </p>
          ) : filteredUsers.length === 0 ? (
            <p className="invite-members-state">
              No available people found.
            </p>
          ) : (
            filteredUsers.map((user) => (
              <label
                className="invite-member-row"
                key={user.id}
              >
                <input
                  type="checkbox"
                  checked={selectedUserIds.includes(user.id)}
                  onChange={() => onToggleUser(user.id)}
                />

                <div className="invite-member-avatar">
                  {(user.username || user.email || "?")
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div className="invite-member-details">
                  <strong>{user.username || "Unknown user"}</strong>
                  <span>{user.email || "Email unavailable"}</span>
                </div>
              </label>
            ))
          )}
        </div>

        {error && (
          <p className="invite-members-error">{error}</p>
        )}

        {success && (
          <p className="invite-members-success">{success}</p>
        )}

        <div className="invite-members-footer">
          <span>
            {selectedUserIds.length} selected
          </span>

          <div>
            <button
              type="button"
              className="invite-members-cancel"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="button"
              className="invite-members-submit"
              onClick={onSubmit}
              disabled={
                selectedUserIds.length === 0 ||
                loading ||
                submitting
              }
            >
              <UserPlus size={16} />
              {submitting ? "Adding..." : "Add Members"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

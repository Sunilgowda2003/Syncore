
import { useEffect } from "react";
import { X, Users, Crown } from "lucide-react";
import "./ManageMembersModal.css";

export default function ManageMembersModal({
  open,
  groupName,
  members = [],
  currentUser,
  createdById,
  loading = false,
  error = "",
  onClose,
}) {
  useEffect(() => {
    if (!open) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") onClose?.();
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="manage-members-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <section
        className="manage-members-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-members-title"
      >
        <header className="manage-members-header">
          <div className="manage-members-heading">
            <div className="manage-members-heading-icon">
              <Users size={20} />
            </div>

            <div>
              <h2 id="manage-members-title">Group members</h2>
              <p>{groupName || "Group conversation"}</p>
            </div>
          </div>

          <button
            type="button"
            className="manage-members-close"
            onClick={onClose}
            aria-label="Close members"
          >
            <X size={19} />
          </button>
        </header>

        <div className="manage-members-summary">
          <span>Members</span>
          <strong>{members.length}</strong>
        </div>

        <div className="manage-members-list">
          {loading ? (
            <div className="manage-members-state">
              <span className="manage-members-spinner" />
              <p>Loading group members...</p>
            </div>
          ) : error ? (
            <div className="manage-members-state manage-members-error">
              {error}
            </div>
          ) : members.length === 0 ? (
            <div className="manage-members-state">
              No members found.
            </div>
          ) : (
            members.map((member) => {
              const isCurrentUser =
                Number(member.userId) === Number(currentUser?.id);

              const isCreator =
                Number(member.userId) === Number(createdById);

              const isAdmin = member.role === "ADMIN";

              const displayName = member.username || member.email || "User";

              return (
                <div
                  className="manage-member-row"
                  key={member.userId}
                >
                  <div className="manage-member-avatar">
                    {displayName.charAt(0).toUpperCase()}
                  </div>

                  <div className="manage-member-details">
                    <strong>
                      {displayName}
                      {isCurrentUser && (
                        <span className="manage-member-you">You</span>
                      )}
                    </strong>

                    <span>
                      {member.email || "Group participant"}
                    </span>
                  </div>

                  <div className="manage-member-role">
                    {isAdmin ? (
                      <>
                        <Crown size={13} />
                        Admin
                      </>
                    ) : (
                      "Member"
                    )}

                    {isCreator && (
                      <small>Creator</small>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <footer className="manage-members-footer">
          <button type="button" onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </div>
  );
}

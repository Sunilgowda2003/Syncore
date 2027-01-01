
import { useEffect } from "react";
import { X, Crown, Users } from "lucide-react";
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
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="manage-members-overlay"
      onClick={onClose}
    >
      <div
        className="manage-members-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="manage-members-header">
          <div className="manage-members-heading">
            <div className="manage-members-heading-icon">
              <Users size={21} />
            </div>

            <div>
              <h2>Manage Members</h2>
              <p>{groupName || "Group conversation"}</p>
            </div>
          </div>

          <button
            type="button"
            className="manage-members-close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </div>

        <div className="manage-members-summary">
          <span>Group members</span>
          <strong>{members.length}</strong>
        </div>

        <div className="manage-members-list">
          {loading ? (
            <div className="manage-members-state">
              <div className="manage-members-spinner" />
              <p>Loading members...</p>
            </div>
          ) : error ? (
            <div className="manage-members-state">
              <p className="manage-members-error">{error}</p>
            </div>
          ) : members.length === 0 ? (
            <div className="manage-members-state">
              <p>No members found.</p>
            </div>
          ) : (
            members.map((member) => {
              const isCreator =
                Number(member.userId) === Number(createdById);

              const isCurrentUser =
                Number(member.userId) === Number(currentUser?.id);

              return (
                <div
                  className="manage-member-row"
                  key={member.userId}
                >
                  <div className="manage-member-avatar">
                    {(member.username || member.email || "?")
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="manage-member-details">
                    <strong>
                      {member.username || member.email || "Unknown user"}

                      {isCurrentUser && (
                        <span className="manage-member-you">
                          You
                        </span>
                      )}
                    </strong>

                    <span>{member.email || "No email available"}</span>
                  </div>

                  <div className="manage-member-role">
                    {isCreator ? (
                      <>
                        <Crown size={13} />
                        Creator
                      </>
                    ) : (
                      member.role || "Member"
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="manage-members-footer">
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

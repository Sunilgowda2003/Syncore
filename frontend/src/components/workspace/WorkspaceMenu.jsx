
import { useEffect, useRef, useState } from "react";
import {
  MoreHorizontal,
  Users,
  UserPlus,
  Copy,
  Pencil,
  LogOut,
  ChevronRight,
} from "lucide-react";

import "./WorkspaceMenu.css";

export default function WorkspaceMenu({
  onManageMembers,
  onInviteMembers,
  onCopyInviteLink,
  onEditWorkspace,
  onLeaveWorkspace,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleAction = (callback) => {
    setOpen(false);
    callback?.();
  };

  const menuItems = [
    {
      label: "Manage members",
      description: "View group members and roles",
      icon: Users,
      action: onManageMembers,
    },
    {
      label: "Invite members",
      description: "Add people to this group",
      icon: UserPlus,
      action: onInviteMembers,
    },
    {
      label: "Copy invite link",
      description: "Share an invitation link",
      icon: Copy,
      action: onCopyInviteLink,
    },
    {
      label: "Edit group details",
      description: "Change group name and description",
      icon: Pencil,
      action: onEditWorkspace,
    },
  ];

  return (
    <div className="workspace-menu-wrapper" ref={menuRef}>
      <button
        type="button"
        className={`workspace-menu-trigger ${open ? "active" : ""}`}
        onClick={() => setOpen((previous) => !previous)}
        disabled={disabled}
        aria-label="Open workspace menu"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <MoreHorizontal size={19} />
      </button>

      {open && (
        <div className="workspace-menu-dropdown" role="menu">
          <div className="workspace-menu-heading">
            <span>GROUP OPTIONS</span>
            <small>Manage your group</small>
          </div>

          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                role="menuitem"
                className="workspace-menu-item"
                key={item.label}
                onClick={() => handleAction(item.action)}
              >
                <span className="workspace-menu-icon">
                  <Icon size={17} />
                </span>

                <span className="workspace-menu-item-content">
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </span>

                <ChevronRight
                  size={15}
                  className="workspace-menu-chevron"
                />
              </button>
            );
          })}

          <div className="workspace-menu-divider" />

          <button
            type="button"
            role="menuitem"
            className="workspace-menu-item workspace-menu-danger"
            onClick={() => handleAction(onLeaveWorkspace)}
          >
            <span className="workspace-menu-icon">
              <LogOut size={17} />
            </span>

            <span className="workspace-menu-item-content">
              <strong>Leave group</strong>
              <small>Exit this group conversation</small>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

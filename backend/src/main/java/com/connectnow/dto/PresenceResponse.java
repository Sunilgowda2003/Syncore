package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.User;

public class PresenceResponse {

    private Long userId;
    private String username;
    private boolean online;
    private LocalDateTime lastSeen;

    public PresenceResponse(User user) {
        this(user, true);
    }

    public PresenceResponse(User user, boolean showOnlineStatus) {
        this.userId = user.getId();
        this.username = user.getUsername();

        this.online = showOnlineStatus && user.isOnline();

        this.lastSeen =
                user.isShowLastSeen()
                        ? user.getLastSeen()
                        : null;
    }

    public Long getUserId() {
        return userId;
    }

    public String getUsername() {
        return username;
    }

    public boolean isOnline() {
        return online;
    }

    public LocalDateTime getLastSeen() {
        return lastSeen;
    }
}
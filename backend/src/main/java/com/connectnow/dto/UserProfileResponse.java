
package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.User;

public class UserProfileResponse {

    private Long id;
    private String username;
    private String email;
    private String profileImage;
    private boolean online;
    private LocalDateTime lastSeen;
    private LocalDateTime createdAt;

    public UserProfileResponse(User user) {
        this.id = user.getId();
        this.username = user.getUsername();
        this.email = user.getEmail();
        this.profileImage = user.getProfileImage();
        this.online = user.isShowOnlineStatus() && user.isOnline();

        this.lastSeen = user.isShowLastSeen()
                ? user.getLastSeen()
                : null;
        this.createdAt = user.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getProfileImage() {
        return profileImage;
    }

    public boolean isOnline() {
        return online;
    }

    public LocalDateTime getLastSeen() {
        return lastSeen;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}

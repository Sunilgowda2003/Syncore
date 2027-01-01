package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.ConversationParticipant;
import com.connectnow.entity.User;

public class ConversationParticipantResponse {

    private Long userId;
    private String username;
    private String email;
    private String profileImage;
    private boolean online;
    private LocalDateTime lastSeen;
    private String role;

    public ConversationParticipantResponse(
            ConversationParticipant participant) {

        this(participant, false);
    }

    public ConversationParticipantResponse(
            ConversationParticipant participant,
            boolean isSelf) {

        User user = participant.getUser();

        this.userId = user.getId();
        this.username = user.getUsername();
        this.email = user.getEmail();
        this.profileImage = user.getProfileImage();

        this.online = isSelf || user.isShowOnlineStatus()
                ? user.isOnline()
                : false;

        this.lastSeen = isSelf || user.isShowLastSeen()
                ? user.getLastSeen()
                : null;

        this.role = participant.getRole().name();
    }

    public Long getUserId() {
        return userId;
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

    public String getRole() {
        return role;
    }
}
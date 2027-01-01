
package com.connectnow.dto;

import java.time.LocalDateTime;

public class GroupInvitationResponse {

    private String token;
    private String inviteUrl;
    private LocalDateTime expiresAt;

    public GroupInvitationResponse(
            String token,
            String inviteUrl,
            LocalDateTime expiresAt) {

        this.token = token;
        this.inviteUrl = inviteUrl;
        this.expiresAt = expiresAt;
    }

    public String getToken() {
        return token;
    }

    public String getInviteUrl() {
        return inviteUrl;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }
}

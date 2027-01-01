package com.connectnow.dto;

import com.connectnow.entity.User;

public class PrivacySettingsResponse {

    private String profileVisibility;
    private boolean showOnlineStatus;
    private boolean showLastSeen;
    private boolean readReceipts;

    public PrivacySettingsResponse(User user) {
        this.profileVisibility = user.getProfileVisibility();
        this.showOnlineStatus = user.isShowOnlineStatus();
        this.showLastSeen = user.isShowLastSeen();
        this.readReceipts = user.isReadReceipts();
    }

    public String getProfileVisibility() {
        return profileVisibility;
    }

    public boolean isShowOnlineStatus() {
        return showOnlineStatus;
    }

    public boolean isShowLastSeen() {
        return showLastSeen;
    }

    public boolean isReadReceipts() {
        return readReceipts;
    }
}
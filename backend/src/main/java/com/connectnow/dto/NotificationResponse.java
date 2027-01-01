
package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.Notification;

public class NotificationResponse {

    private Long id;
    private String type;
    private String content;
    private Long referenceId;
    private boolean read;
    private LocalDateTime createdAt;

    public NotificationResponse(Notification notification) {
        this.id = notification.getId();
        this.type = notification.getType();
        this.content = notification.getContent();
        this.referenceId = notification.getReferenceId();
        this.read = notification.isRead();
        this.createdAt = notification.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public String getType() {
        return type;
    }

    public String getContent() {
        return content;
    }

    public Long getReferenceId() {
        return referenceId;
    }

    public boolean isRead() {
        return read;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}

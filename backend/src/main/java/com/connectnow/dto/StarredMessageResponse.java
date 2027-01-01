
package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.StarredMessage;

public class StarredMessageResponse {

    private Long id;
    private Long messageId;
    private Long conversationId;
    private Long senderId;
    private String senderUsername;
    private String content;
    private LocalDateTime createdAt;
    private LocalDateTime starredAt;

    public StarredMessageResponse(StarredMessage starredMessage) {

        this.id = starredMessage.getId();

        var message = starredMessage.getMessage();

        this.messageId = message.getId();
        this.conversationId = message.getConversation().getId();
        this.senderId = message.getSender().getId();
        this.senderUsername = message.getSender().getUsername();

        this.content = message.isDeleted()
                ? "This message was deleted"
                : message.getContent();

        this.createdAt = message.getCreatedAt();
        this.starredAt = starredMessage.getStarredAt();
    }

    public Long getId() {
        return id;
    }

    public Long getMessageId() {
        return messageId;
    }

    public Long getConversationId() {
        return conversationId;
    }

    public Long getSenderId() {
        return senderId;
    }

    public String getSenderUsername() {
        return senderUsername;
    }

    public String getContent() {
        return content;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getStarredAt() {
        return starredAt;
    }
}

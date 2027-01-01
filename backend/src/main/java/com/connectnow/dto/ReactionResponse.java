
package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.MessageReaction;

public class ReactionResponse {

    private Long id;
    private Long messageId;
    private Long userId;
    private String username;
    private String emoji;
    private LocalDateTime createdAt;

    public ReactionResponse(MessageReaction reaction) {

        this.id = reaction.getId();
        this.messageId = reaction.getMessage().getId();
        this.userId = reaction.getUser().getId();
        this.username = reaction.getUser().getUsername();
        this.emoji = reaction.getEmoji();
        this.createdAt = reaction.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public Long getMessageId() {
        return messageId;
    }

    public Long getUserId() {
        return userId;
    }

    public String getUsername() {
        return username;
    }

    public String getEmoji() {
        return emoji;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}

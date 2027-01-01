package com.connectnow.dto;

import java.time.LocalDateTime;

import com.connectnow.entity.MessageReceipt;

public class MessageReceiptResponse {

    private Long messageId;
    private Long userId;
    private String username;
    private LocalDateTime deliveredAt;
    private LocalDateTime readAt;

    public MessageReceiptResponse(MessageReceipt receipt) {

        this.messageId = receipt.getMessage().getId();
        this.userId = receipt.getUser().getId();
        this.username = receipt.getUser().getUsername();

        this.deliveredAt = receipt.getDeliveredAt();

        this.readAt = receipt.getUser().isReadReceipts()
                ? receipt.getReadAt()
                : null;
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

    public LocalDateTime getDeliveredAt() {
        return deliveredAt;
    }

    public LocalDateTime getReadAt() {
        return readAt;
    }
}
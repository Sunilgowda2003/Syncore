
package com.connectnow.dto;

import java.time.LocalDateTime;

import java.util.List;
import java.util.Collections;
import com.connectnow.entity.MessageAttachment;

import com.connectnow.entity.Message;

public class MessageResponse {

    private Long id;
    private Long conversationId;
    private Long senderId;
    private String senderUsername;
    private String content;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private boolean edited;
    private boolean deleted;

    private boolean forwarded;
    private boolean pinned;
    private Long forwardedFromMessageId;
    private String forwardedFromUsername;

    // Reply information
    private Long replyToMessageId;
    private String replyToContent;
    private Long replyToSenderId;
    private String replyToSenderUsername;
    private List<AttachmentResponse> attachments = Collections.emptyList();

    public MessageResponse() {
    }

    // Constructor using Message entity
    public MessageResponse(Message message) {

        this.id = message.getId();
        this.conversationId = message.getConversation().getId();
        this.senderId = message.getSender().getId();
        this.senderUsername = message.getSender().getUsername();

        this.content = message.isDeleted()
                ? "This message was deleted"
                : message.getContent();

        this.createdAt = message.getCreatedAt();
        this.updatedAt = message.getUpdatedAt();
        this.edited = message.isEdited();
        this.deleted = message.isDeleted();
        this.forwarded = message.isForwarded();
        this.pinned = message.isPinned();
        this.forwardedFromMessageId = message.getForwardedFromMessageId();

        if (message.isForwarded()
                && message.getForwardedFromMessageId() != null) {

            this.forwardedFromUsername = message.getForwardedFromUsername();
        }

        // Map reply information
        if (message.getReplyTo() != null) {

            Message originalMessage = message.getReplyTo();

            this.replyToMessageId = originalMessage.getId();

            this.replyToContent = originalMessage.isDeleted()
                    ? "This message was deleted"
                    : originalMessage.getContent();

            this.replyToSenderId = originalMessage.getSender().getId();

            this.replyToSenderUsername =
                    originalMessage.getSender().getUsername();
        }
     // Map message attachments
        if (!message.isDeleted() && message.getAttachments() != null) {
            this.attachments = message.getAttachments()
                    .stream()
                    .map(AttachmentResponse::new)
                    .toList();
        }
    }

    // Getters and setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getConversationId() {
        return conversationId;
    }

    public void setConversationId(Long conversationId) {
        this.conversationId = conversationId;
    }

    public Long getSenderId() {
        return senderId;
    }

    public void setSenderId(Long senderId) {
        this.senderId = senderId;
    }

    public String getSenderUsername() {
        return senderUsername;
    }

    public void setSenderUsername(String senderUsername) {
        this.senderUsername = senderUsername;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public boolean isEdited() {
        return edited;
    }

    public void setEdited(boolean edited) {
        this.edited = edited;
    }

    public boolean isDeleted() {
        return deleted;
    }

    public void setDeleted(boolean deleted) {
        this.deleted = deleted;
    }

    public boolean isForwarded() {
        return forwarded;
    }

    public void setForwarded(boolean forwarded) {
        this.forwarded = forwarded;
    }

    public boolean isPinned() {
        return pinned;
    }

    public void setPinned(boolean pinned) {
        this.pinned = pinned;
    }

    public Long getForwardedFromMessageId() {
        return forwardedFromMessageId;
    }

    public void setForwardedFromMessageId(Long forwardedFromMessageId) {
        this.forwardedFromMessageId = forwardedFromMessageId;
    }

    public String getForwardedFromUsername() {
        return forwardedFromUsername;
    }

    public void setForwardedFromUsername(String forwardedFromUsername) {
        this.forwardedFromUsername = forwardedFromUsername;
    }

    public Long getReplyToMessageId() {
        return replyToMessageId;
    }

    public void setReplyToMessageId(Long replyToMessageId) {
        this.replyToMessageId = replyToMessageId;
    }

    public String getReplyToContent() {
        return replyToContent;
    }

    public void setReplyToContent(String replyToContent) {
        this.replyToContent = replyToContent;
    }

    public Long getReplyToSenderId() {
        return replyToSenderId;
    }

    public void setReplyToSenderId(Long replyToSenderId) {
        this.replyToSenderId = replyToSenderId;
    }

    public String getReplyToSenderUsername() {
        return replyToSenderUsername;
    }

    public void setReplyToSenderUsername(String replyToSenderUsername) {
        this.replyToSenderUsername = replyToSenderUsername;
    }

    public List<AttachmentResponse> getAttachments() {
        return attachments;
    }

    public void setAttachments(List<AttachmentResponse> attachments) {
        this.attachments = attachments;
    }


}

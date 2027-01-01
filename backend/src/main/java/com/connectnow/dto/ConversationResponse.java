package com.connectnow.dto;

import java.time.LocalDateTime;
import java.util.List;

import com.connectnow.entity.Conversation;
import com.connectnow.entity.ConversationParticipant;

public class ConversationResponse {

    private Long id;
    private String name;
    private String description;
    private String groupImage;
    private String type;
    private Long createdById;
    private List<ConversationParticipantResponse> participants;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public ConversationResponse(Conversation conversation) {
        this(conversation, null);
    }

    public ConversationResponse(
            Conversation conversation,
            Long currentUserId) {

        this.id = conversation.getId();
        this.name = conversation.getName();
        this.description = conversation.getDescription();
        this.groupImage = conversation.getGroupImage();
        this.type = conversation.getType().name();
        this.createdById = conversation.getCreatedBy().getId();

        this.participants = conversation.getParticipants()
                .stream()
                .map(participant ->
                        new ConversationParticipantResponse(
                                participant,
                                currentUserId != null &&
                                participant.getUser().getId().equals(currentUserId)
                        )
                )
                .toList();

        this.createdAt = conversation.getCreatedAt();
        this.updatedAt = conversation.getUpdatedAt();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public String getType() {
        return type;
    }

    public Long getCreatedById() {
        return createdById;
    }

    public List<ConversationParticipantResponse> getParticipants() {
        return participants;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
    public String getGroupImage() {
        return groupImage;
    }
}
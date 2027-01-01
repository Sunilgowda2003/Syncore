package com.connectnow.dto;

import java.util.List;

import com.connectnow.entity.ConversationType;

public class CreateConversationRequest {

    private String name;

    private ConversationType type;

    private List<Long> participantIds;

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public ConversationType getType() {
        return type;
    }

    public void setType(ConversationType type) {
        this.type = type;
    }

    public List<Long> getParticipantIds() {
        return participantIds;
    }

    public void setParticipantIds(List<Long> participantIds) {
        this.participantIds = participantIds;
    }
}
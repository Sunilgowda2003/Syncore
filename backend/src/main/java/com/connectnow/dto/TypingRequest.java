
package com.connectnow.dto;

public class TypingRequest {

    private Long conversationId;
    private boolean typing;

    public TypingRequest() {
    }

    public TypingRequest(Long conversationId, boolean typing) {
        this.conversationId = conversationId;
        this.typing = typing;
    }

    public Long getConversationId() {
        return conversationId;
    }

    public void setConversationId(Long conversationId) {
        this.conversationId = conversationId;
    }

    public boolean isTyping() {
        return typing;
    }

    public void setTyping(boolean typing) {
        this.typing = typing;
    }
}

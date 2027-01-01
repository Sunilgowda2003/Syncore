
package com.connectnow.dto;

public class SendMessageRequest {

    private Long conversationId;
    private String content;
    private Long replyToMessageId;

    public SendMessageRequest() {
    }

    public SendMessageRequest(
            Long conversationId,
            String content,
            Long replyToMessageId) {
        this.conversationId = conversationId;
        this.content = content;
        this.replyToMessageId = replyToMessageId;
    }

    public Long getConversationId() {
        return conversationId;
    }

    public void setConversationId(Long conversationId) {
        this.conversationId = conversationId;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public Long getReplyToMessageId() {
        return replyToMessageId;
    }

    public void setReplyToMessageId(Long replyToMessageId) {
        this.replyToMessageId = replyToMessageId;
    }
}

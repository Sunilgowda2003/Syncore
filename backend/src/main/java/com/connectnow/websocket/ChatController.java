
package com.connectnow.websocket;

import java.security.Principal;
import java.util.List;
import java.util.Map;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import com.connectnow.dto.MessageResponse;
import com.connectnow.dto.ReactionRequest;
import com.connectnow.dto.ReactionResponse;
import com.connectnow.dto.SendMessageRequest;
import com.connectnow.entity.Message;
import com.connectnow.repository.MessageRepository;
import com.connectnow.service.MessageReactionService;
import com.connectnow.service.MessageReceiptService;
import com.connectnow.service.MessageService;
import com.connectnow.service.UserService;

@Controller
public class ChatController {

    private final MessageService messageService;
    private final MessageReceiptService receiptService;
    private final MessageReactionService reactionService;
    private final MessageRepository messageRepository;
    private final UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatController(
            MessageService messageService,
            MessageReceiptService receiptService,
            MessageReactionService reactionService,
            MessageRepository messageRepository,
            UserService userService,
            SimpMessagingTemplate messagingTemplate) {

        this.messageService = messageService;
        this.receiptService = receiptService;
        this.reactionService = reactionService;
        this.messageRepository = messageRepository;
        this.userService = userService;
        this.messagingTemplate = messagingTemplate;
    }

    // RECEIVE AND BROADCAST REAL-TIME MESSAGES
    @MessageMapping("/chat.send")
    public void sendMessage(
            @Payload SendMessageRequest request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        MessageResponse savedMessage =
                messageService.sendMessage(
                        request,
                        principal.getName());

        String destination =
                "/topic/conversation/" + savedMessage.getConversationId();

        messagingTemplate.convertAndSend(
                destination,
                savedMessage);
    }

    // HANDLE MESSAGE DELIVERY ACKNOWLEDGEMENT
    @MessageMapping("/chat.delivered")
    public void markMessageDelivered(
            @Payload Map<String, Long> request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        if (request == null || request.get("messageId") == null) {
            throw new IllegalArgumentException(
                    "Message ID is required");
        }

        Long messageId = request.get("messageId");
        String email = principal.getName();

        receiptService.markDelivered(messageId, email);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Message not found"));

        Long conversationId = message.getConversation().getId();
        Long recipientId = userService.getUserByEmail(email).getId();

        Map<String, Object> event = Map.of(
                "type", "DELIVERED",
                "messageId", messageId,
                "conversationId", conversationId,
                "userId", recipientId
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + conversationId,
                (Object) event);
    }

    // HANDLE CONVERSATION READ ACKNOWLEDGEMENT
    @MessageMapping("/chat.read")
    public void markConversationAsRead(
            @Payload Map<String, Long> request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        if (request == null || request.get("conversationId") == null) {
            throw new IllegalArgumentException(
                    "Conversation ID is required");
        }

        Long conversationId = request.get("conversationId");
        String email = principal.getName();

        List<Long> readMessageIds =
                receiptService.markConversationAsRead(
                        conversationId,
                        email);

        var reader = userService.getUserByEmail(email);

        if (reader.isReadReceipts()) {

            Map<String, Object> event = Map.of(
                    "type", "READ",
                    "conversationId", conversationId,
                    "userId", reader.getId(),
                    "messageIds", readMessageIds
            );

            messagingTemplate.convertAndSend(
                    "/topic/conversation/" + conversationId,
                    (Object) event
            );
        }
    }

    // ADD AND BROADCAST MESSAGE REACTION
    @MessageMapping("/chat.reaction")
    public void addReaction(
            @Payload ReactionRequest request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        ReactionResponse reaction =
                reactionService.addReaction(
                        request,
                        principal.getName());

        Message message = messageRepository
                .findById(reaction.getMessageId())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Message not found"));

        Long conversationId = message.getConversation().getId();

        Map<String, Object> event = Map.of(
                "type", "REACTION_ADDED",
                "reactionId", reaction.getId(),
                "messageId", reaction.getMessageId(),
                "conversationId", conversationId,
                "userId", reaction.getUserId(),
                "username", reaction.getUsername(),
                "emoji", reaction.getEmoji()
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + conversationId,
                (Object) event);
    }

    // REMOVE AND BROADCAST MESSAGE REACTION
    @MessageMapping("/chat.reaction.remove")
    public void removeReaction(
            @Payload Map<String, Object> request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        if (request == null
                || !(request.get("messageId") instanceof Number)
                || !(request.get("emoji") instanceof String)) {

            throw new IllegalArgumentException(
                    "Message ID and emoji are required");
        }

        Long messageId =
                ((Number) request.get("messageId")).longValue();

        String emoji = (String) request.get("emoji");
        String email = principal.getName();

        reactionService.removeReaction(
                messageId,
                emoji,
                email);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Message not found"));

        Long conversationId = message.getConversation().getId();

        var user = userService.getUserByEmail(email);

        Map<String, Object> event = Map.of(
                "type", "REACTION_REMOVED",
                "messageId", messageId,
                "conversationId", conversationId,
                "userId", user.getId(),
                "username", user.getUsername(),
                "emoji", emoji
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + conversationId,
                (Object) event);
    }

    // EDIT MESSAGE AND BROADCAST TO CONVERSATION
    @MessageMapping("/chat.edit")
    public void editMessage(
            @Payload Map<String, Object> request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        if (request == null
                || !(request.get("messageId") instanceof Number)
                || !(request.get("content") instanceof String)) {

            throw new IllegalArgumentException(
                    "Message ID and content are required");
        }

        Long messageId =
                ((Number) request.get("messageId")).longValue();

        String content = (String) request.get("content");

        MessageResponse updatedMessage =
                messageService.editMessage(
                        messageId,
                        content,
                        principal.getName());

        Long conversationId = updatedMessage.getConversationId();

        Map<String, Object> event = Map.of(
                "type", "MESSAGE_EDITED",
                "message", updatedMessage
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + conversationId,
                (Object) event);
    }

    // DELETE MESSAGE AND BROADCAST TO CONVERSATION
    @MessageMapping("/chat.delete")
    public void deleteMessage(
            @Payload Map<String, Object> request,
            Principal principal) {

        if (principal == null) {
            throw new IllegalStateException(
                    "WebSocket authentication required");
        }

        if (request == null
                || !(request.get("messageId") instanceof Number)) {

            throw new IllegalArgumentException(
                    "Message ID is required");
        }

        Long messageId =
                ((Number) request.get("messageId")).longValue();

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Message not found"));

        Long conversationId = message.getConversation().getId();

        messageService.deleteMessage(
                messageId,
                principal.getName());

        Map<String, Object> event = Map.of(
                "type", "MESSAGE_DELETED",
                "messageId", messageId,
                "conversationId", conversationId
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + conversationId,
                (Object) event);
    }
}

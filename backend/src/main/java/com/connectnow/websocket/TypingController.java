
package com.connectnow.websocket;

import java.security.Principal;
import java.util.Map;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Controller;

import com.connectnow.dto.TypingRequest;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.UserRepository;

@Controller
public class TypingController {

    private final SimpMessagingTemplate messagingTemplate;
    private final UserRepository userRepository;
    private final ConversationParticipantRepository participantRepository;

    public TypingController(
            SimpMessagingTemplate messagingTemplate,
            UserRepository userRepository,
            ConversationParticipantRepository participantRepository) {

        this.messagingTemplate = messagingTemplate;
        this.userRepository = userRepository;
        this.participantRepository = participantRepository;
    }

    @MessageMapping("/chat.typing")
    public void handleTyping(
            @Payload TypingRequest request,
            Principal principal) {

        // Check WebSocket authentication
        if (principal == null) {
            throw new AccessDeniedException(
                    "WebSocket authentication required");
        }

        // Validate request
        if (request == null || request.getConversationId() == null) {
            throw new IllegalArgumentException(
                    "Conversation ID is required");
        }

        // Identify authenticated user
        String email = principal.getName();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new AccessDeniedException(
                        "User not found"));

        Long conversationId = request.getConversationId();

        // Verify conversation participation
        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        conversationId,
                        user.getId());

        if (!isParticipant) {
            throw new AccessDeniedException(
                    "You are not a participant in this conversation");
        }

        // Prepare typing event
        Map<String, Object> typingEvent = Map.of(
                "conversationId", conversationId,
                "userId", user.getId(),
                "username", user.getUsername(),
                "typing", request.isTyping()
        );

        // Broadcast typing event to conversation participants
        String destination = "/topic/conversation/" + conversationId;

        messagingTemplate.convertAndSend(
                destination,
                (Object) typingEvent
        );
    }
}

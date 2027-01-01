package com.connectnow.websocket;

import java.security.Principal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.UserRepository;

@Component
public class ConversationSubscriptionInterceptor implements ChannelInterceptor {

    private static final Pattern CONVERSATION_TOPIC =
            Pattern.compile("^/topic/conversation/(\\d+)$");

    private final ConversationParticipantRepository participantRepository;
    private final UserRepository userRepository;

    public ConversationSubscriptionInterceptor(
            ConversationParticipantRepository participantRepository,
            UserRepository userRepository) {

        this.participantRepository = participantRepository;
        this.userRepository = userRepository;
    }

    @Override
    public Message<?> preSend(
            Message<?> message,
            MessageChannel channel) {

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(
                        message,
                        StompHeaderAccessor.class
                );

        if (accessor == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();

        // Clients must not publish directly to broker destinations.
        if (StompCommand.SEND.equals(command)) {

            String destination = accessor.getDestination();

            if (destination != null
                    && (destination.startsWith("/topic/")
                    || destination.startsWith("/queue/"))) {

                throw new AccessDeniedException(
                        "Direct publishing to broker destinations is not allowed"
                );
            }
        }

        // Validate conversation membership before subscribing.
        if (StompCommand.SUBSCRIBE.equals(command)) {

            Principal principal = accessor.getUser();

            if (principal == null) {
                throw new AccessDeniedException(
                        "WebSocket authentication required"
                );
            }

            String destination = accessor.getDestination();

            if (destination == null) {
                throw new AccessDeniedException(
                        "Subscription destination is required"
                );
            }

         // Allow authenticated users to receive presence updates
            if ("/topic/presence".equals(destination)) {
                return message;
            }

         // Allow authenticated users to receive their private notifications
            if ("/user/queue/notifications".equals(destination)) {
                return message;
            }

         // Allow authenticated users to receive private calling signals
            if ("/user/queue/calls".equals(destination)) {
                return message;
            }


            Matcher matcher = CONVERSATION_TOPIC.matcher(destination);

            if (!matcher.matches()) {
                throw new AccessDeniedException(
                        "Subscription destination is not allowed"
                );
            }

            Long conversationId = Long.parseLong(matcher.group(1));

            User user = userRepository.findByEmail(principal.getName())
                    .orElseThrow(() -> new AccessDeniedException(
                            "Authenticated user not found"
                    ));

            boolean isParticipant = participantRepository
                    .existsByConversationIdAndUserId(
                            conversationId,
                            user.getId()
                    );

            if (!isParticipant) {
                throw new AccessDeniedException(
                        "You are not a participant in this conversation"
                );
            }
        }

        return message;
    }
}
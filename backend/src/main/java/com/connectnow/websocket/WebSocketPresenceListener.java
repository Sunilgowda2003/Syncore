
package com.connectnow.websocket;

import java.security.Principal;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import com.connectnow.service.PresenceService;

@Component
public class WebSocketPresenceListener {

    private final PresenceService presenceService;

    public WebSocketPresenceListener(
            PresenceService presenceService) {
        this.presenceService = presenceService;
    }

    @EventListener
    public void handleSessionConnected(
            SessionConnectedEvent event) {

        StompHeaderAccessor accessor =
                StompHeaderAccessor.wrap(event.getMessage());

        Principal principal = accessor.getUser();
        String sessionId = accessor.getSessionId();

        if (principal == null || sessionId == null) {
            return;
        }

        presenceService.userConnected(
                principal.getName(),
                sessionId
        );

        System.out.println(
                "User connected: " + principal.getName()
        );
    }

    @EventListener
    public void handleSessionDisconnected(
            SessionDisconnectEvent event) {

        Principal principal = event.getUser();
        String sessionId = event.getSessionId();

        if (principal == null || sessionId == null) {
            return;
        }

        presenceService.userDisconnected(
                principal.getName(),
                sessionId
        );

        System.out.println(
                "User disconnected: " + principal.getName()
        );
    }
}


package com.connectnow.service;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.connectnow.dto.PresenceResponse;
import com.connectnow.entity.User;
import com.connectnow.repository.UserRepository;

@Service
public class PresenceService {

    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private final Map<String, Set<String>> activeSessions =
            new ConcurrentHashMap<>();

    public PresenceService(
            UserRepository userRepository,
            SimpMessagingTemplate messagingTemplate) {
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public void userConnected(String email, String sessionId) {

        synchronized (activeSessions) {

            Set<String> sessions = activeSessions.computeIfAbsent(
                    email,
                    key -> new HashSet<>()
            );

            boolean wasOffline = sessions.isEmpty();

            sessions.add(sessionId);

            if (wasOffline) {
                updatePresence(email, true);
            }
        }
    }

    @Transactional
    public void userDisconnected(String email, String sessionId) {

        synchronized (activeSessions) {

            Set<String> sessions = activeSessions.get(email);

            if (sessions == null) {
                return;
            }

            sessions.remove(sessionId);

            if (sessions.isEmpty()) {
                activeSessions.remove(email);
                updatePresence(email, false);
            }
        }
    }

    private void updatePresence(String email, boolean online) {

        userRepository.findByEmail(email).ifPresent(user -> {

            user.setOnline(online);

            if (!online) {
                user.setLastSeen(LocalDateTime.now());
            }

            User savedUser = userRepository.save(user);

            PresenceResponse response =
                    new PresenceResponse(
                            savedUser,
                            savedUser.isShowOnlineStatus()
                    );

            messagingTemplate.convertAndSend(
                    "/topic/presence",
                    response
            );
        });
    }

    public void broadcastCurrentPresence(User user) {

        PresenceResponse response =
                new PresenceResponse(
                        user,
                        user.isShowOnlineStatus()
                );

        messagingTemplate.convertAndSend(
                "/topic/presence",
                response
        );
    }
}

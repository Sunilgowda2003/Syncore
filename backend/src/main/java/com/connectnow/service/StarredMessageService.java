
package com.connectnow.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.entity.Message;
import com.connectnow.entity.StarredMessage;
import com.connectnow.entity.User;
import com.connectnow.repository.MessageRepository;
import com.connectnow.repository.StarredMessageRepository;
import com.connectnow.repository.ConversationParticipantRepository;

import java.util.List;

import com.connectnow.dto.StarredMessageResponse;

@Service
public class StarredMessageService {

    private final StarredMessageRepository starredMessageRepository;
    private final MessageRepository messageRepository;
    private final UserService userService;
    private final ConversationParticipantRepository participantRepository;

    public StarredMessageService(
            StarredMessageRepository starredMessageRepository,
            MessageRepository messageRepository,
            UserService userService,
            ConversationParticipantRepository participantRepository) {

        this.starredMessageRepository = starredMessageRepository;
        this.messageRepository = messageRepository;
        this.userService = userService;
        this.participantRepository = participantRepository;
    }

    @Transactional
    public void starMessage(Long messageId, String currentUserEmail) {

        User user = userService.getUserByEmail(currentUserEmail);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"
                ));

        if (message.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot star a deleted message"
            );
        }

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        message.getConversation().getId(),
                        user.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this message"
            );
        }

        if (!starredMessageRepository.existsByUserIdAndMessageId(
                user.getId(), messageId)) {

            StarredMessage starredMessage = new StarredMessage();
            starredMessage.setUser(user);
            starredMessage.setMessage(message);

            starredMessageRepository.save(starredMessage);
        }
    }

    @Transactional
    public void unstarMessage(Long messageId, String currentUserEmail) {

        User user = userService.getUserByEmail(currentUserEmail);

        StarredMessage starredMessage =
                starredMessageRepository
                        .findByUserIdAndMessageId(user.getId(), messageId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Starred message not found"
                        ));

        starredMessageRepository.delete(starredMessage);
    }

    @Transactional(readOnly = true)
    public List<StarredMessageResponse> getStarredMessages(
            String currentUserEmail) {

        User user = userService.getUserByEmail(currentUserEmail);

        return starredMessageRepository
                .findByUserIdOrderByStarredAtDesc(user.getId())
                .stream()
                .map(StarredMessageResponse::new)
                .toList();
    }
}

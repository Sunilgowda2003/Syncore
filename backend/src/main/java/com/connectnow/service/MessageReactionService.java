
package com.connectnow.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.dto.ReactionRequest;
import com.connectnow.dto.ReactionResponse;
import com.connectnow.entity.Message;
import com.connectnow.entity.MessageReaction;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.MessageReactionRepository;
import com.connectnow.repository.MessageRepository;
import com.connectnow.repository.UserRepository;

@Service
public class MessageReactionService {

    private final MessageReactionRepository reactionRepository;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ConversationParticipantRepository participantRepository;

    public MessageReactionService(
            MessageReactionRepository reactionRepository,
            MessageRepository messageRepository,
            UserRepository userRepository,
            ConversationParticipantRepository participantRepository) {

        this.reactionRepository = reactionRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.participantRepository = participantRepository;
    }

    // ADD REACTION
    @Transactional
    public ReactionResponse addReaction(
            ReactionRequest request,
            String userEmail) {

        if (request == null || request.getMessageId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message ID is required");
        }

        String emoji = request.getEmoji();

        if (emoji == null || emoji.isBlank() || emoji.length() > 20) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A valid emoji is required");
        }

        User user = getUser(userEmail);

        Message message = messageRepository
                .findById(request.getMessageId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"));

        validateParticipant(message, user);

        if (message.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot react to a deleted message");
        }

        MessageReaction reaction = reactionRepository
                .findByMessageIdAndUserIdAndEmoji(
                        message.getId(),
                        user.getId(),
                        emoji)
                .orElse(null);

        if (reaction != null) {
            return new ReactionResponse(reaction);
        }

        MessageReaction newReaction = new MessageReaction();
        newReaction.setMessage(message);
        newReaction.setUser(user);
        newReaction.setEmoji(emoji);

        MessageReaction savedReaction =
                reactionRepository.save(newReaction);

        return new ReactionResponse(savedReaction);
    }

    // REMOVE REACTION
    @Transactional
    public void removeReaction(
            Long messageId,
            String emoji,
            String userEmail) {

        if (emoji == null || emoji.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Emoji is required");
        }

        User user = getUser(userEmail);

        Message message = messageRepository
                .findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"));

        validateParticipant(message, user);

        reactionRepository.deleteByMessageIdAndUserIdAndEmoji(
                messageId,
                user.getId(),
                emoji);
    }

    // GET MESSAGE REACTIONS
    @Transactional(readOnly = true)
    public List<ReactionResponse> getMessageReactions(
            Long messageId,
            String userEmail) {

        User user = getUser(userEmail);

        Message message = messageRepository
                .findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"));

        validateParticipant(message, user);

        return reactionRepository.findByMessageId(messageId)
                .stream()
                .map(ReactionResponse::new)
                .toList();
    }

    // GET USER
    private User getUser(String email) {

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"));
    }

    // VALIDATE CONVERSATION PARTICIPANT
    private void validateParticipant(Message message, User user) {

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        message.getConversation().getId(),
                        user.getId());

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a participant in this conversation");
        }
    }
}

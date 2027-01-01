
package com.connectnow.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.dto.MessageReceiptResponse;
import com.connectnow.entity.ConversationParticipant;
import com.connectnow.entity.Message;
import com.connectnow.entity.MessageReceipt;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.MessageReceiptRepository;
import com.connectnow.repository.MessageRepository;
import com.connectnow.repository.UserRepository;

@Service
public class MessageReceiptService {

    private final MessageReceiptRepository receiptRepository;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ConversationParticipantRepository participantRepository;

    public MessageReceiptService(
            MessageReceiptRepository receiptRepository,
            MessageRepository messageRepository,
            UserRepository userRepository,
            ConversationParticipantRepository participantRepository) {

        this.receiptRepository = receiptRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.participantRepository = participantRepository;
    }

    // Create pending receipt records for all recipients.
    @Transactional
    public void createReceiptsForMessage(Message message) {

        List<ConversationParticipant> participants =
                participantRepository.findByConversationId(
                        message.getConversation().getId());

        for (ConversationParticipant participant : participants) {

            User recipient = participant.getUser();

            if (recipient.getId().equals(message.getSender().getId())) {
                continue;
            }

            boolean exists = receiptRepository.existsByMessageIdAndUserId(
                    message.getId(),
                    recipient.getId());

            if (!exists) {
                MessageReceipt receipt = new MessageReceipt();
                receipt.setMessage(message);
                receipt.setUser(recipient);

                receiptRepository.save(receipt);
            }
        }
    }

    // Mark a message as delivered to a recipient.
    @Transactional
    public void markDelivered(Long messageId, String userEmail) {

        MessageReceipt receipt = getAuthorizedReceipt(
                messageId, userEmail);

        if (receipt.getDeliveredAt() == null) {
            receipt.setDeliveredAt(LocalDateTime.now());
            receiptRepository.save(receipt);
        }
    }

    // Mark all messages in a conversation as read by the recipient.

@Transactional
public List<Long> markConversationAsRead(
        Long conversationId,
        String userEmail) {

    User user = getUser(userEmail);

    List<ConversationParticipant> participants =
            participantRepository.findByConversationId(conversationId);

    boolean isParticipant = participants.stream()
            .anyMatch(participant ->
                    participant.getUser().getId().equals(user.getId()));

    if (!isParticipant) {
        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You are not a participant in this conversation");
    }

    List<Long> readMessageIds = new java.util.ArrayList<>();

    List<Message> messages =
            messageRepository.findByConversationIdOrderByCreatedAtAsc(
                    conversationId);

    for (Message message : messages) {

        if (message.isDeleted()
                || message.getSender().getId().equals(user.getId())) {
            continue;
        }

        receiptRepository.findByMessageIdAndUserId(
                message.getId(),
                user.getId()
        ).ifPresent(receipt -> {

            if (receipt.getDeliveredAt() == null) {
                receipt.setDeliveredAt(LocalDateTime.now());
            }

            if (receipt.getReadAt() == null) {
                receipt.setReadAt(LocalDateTime.now());
            }

            receiptRepository.save(receipt);
            readMessageIds.add(message.getId());
        });
    }

    return readMessageIds;
}


    // Retrieve receipts for a message.
    @Transactional(readOnly = true)
    public List<MessageReceiptResponse> getMessageReceipts(
            Long messageId,
            String userEmail) {

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"));

        User user = getUser(userEmail);

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        message.getConversation().getId(),
                        user.getId());

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a participant in this conversation");
        }

        return receiptRepository.findByMessageId(messageId)
                .stream()
                .map(MessageReceiptResponse::new)
                .toList();
    }

    private MessageReceipt getAuthorizedReceipt(
            Long messageId,
            String userEmail) {

        User user = getUser(userEmail);

        return receiptRepository.findByMessageIdAndUserId(
                messageId,
                user.getId()
        ).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Message receipt not found"));
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"));
    }

 // Retrieve all receipts for a conversation.
    @Transactional(readOnly = true)
    public List<MessageReceiptResponse> getConversationReceipts(
            Long conversationId,
            String userEmail) {

        User user = getUser(userEmail);

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        conversationId,
                        user.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a participant in this conversation"
            );
        }

        return receiptRepository.findAllByConversationId(conversationId)
                .stream()
                .map(MessageReceiptResponse::new)
                .toList();
    }
}

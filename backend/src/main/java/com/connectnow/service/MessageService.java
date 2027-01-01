
package com.connectnow.service;

import java.util.List;
import java.time.LocalDateTime;
import com.connectnow.service.NotificationService;
import com.connectnow.dto.ForwardMessageRequest;
import com.connectnow.repository.MessageReceiptRepository;
import org.springframework.web.multipart.MultipartFile;



import com.connectnow.entity.MessageAttachment;
import com.connectnow.repository.MessageAttachmentRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.dto.MessageResponse;
import com.connectnow.dto.SendMessageRequest;
import com.connectnow.entity.Conversation;
import com.connectnow.entity.ConversationParticipant;
import com.connectnow.entity.Message;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.ConversationRepository;
import com.connectnow.repository.MessageRepository;

@Service
@Transactional
public class MessageService {

    private final MessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository participantRepository;
    private final UserService userService;
    private final MessageReceiptService messageReceiptService;
    private final MessageReceiptRepository messageReceiptRepository;
    private final MessageAttachmentRepository attachmentRepository;
    private final FileStorageService fileStorageService;
    private final NotificationService notificationService;


    public MessageService(
            MessageRepository messageRepository,
            ConversationRepository conversationRepository,
            ConversationParticipantRepository participantRepository,
            UserService userService,
            MessageReceiptService messageReceiptService,
            MessageReceiptRepository messageReceiptRepository,
            MessageAttachmentRepository attachmentRepository,
            FileStorageService fileStorageService,
            NotificationService notificationService) {

        this.messageRepository = messageRepository;
        this.conversationRepository = conversationRepository;
        this.participantRepository = participantRepository;
        this.userService = userService;
        this.messageReceiptService = messageReceiptService;
        this.attachmentRepository = attachmentRepository;
        this.fileStorageService = fileStorageService;
        this.messageReceiptRepository = messageReceiptRepository;
        this.notificationService = notificationService;
    }

    // Send a message
    public MessageResponse sendMessage(
            SendMessageRequest request,
            String currentUserEmail) {

        if (request == null || request.getConversationId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Conversation ID is required"
            );
        }

        if (request.getContent() == null
                || request.getContent().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message content cannot be empty"
            );
        }

        User sender = userService.getUserByEmail(currentUserEmail);
        Long conversationId = request.getConversationId();

        // Check whether conversation exists
        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        // Check whether sender belongs to conversation
        boolean isParticipant = participantRepository
                .existsByConversationIdAndUserId(
                        conversationId,
                        sender.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a participant in this conversation"
            );
        }

        // Create message
        Message message = new Message();
        message.setContent(request.getContent().trim());
        message.setSender(sender);
        message.setConversation(conversation);

        // Handle reply
        if (request.getReplyToMessageId() != null) {

            Message originalMessage = messageRepository
                    .findById(request.getReplyToMessageId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Original message not found"
                    ));

            // Original message must belong to the same conversation
            if (!originalMessage.getConversation()
                    .getId().equals(conversationId)) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Cannot reply to a message from another conversation"
                );
            }

            // Prevent replies to deleted messages
            if (originalMessage.isDeleted()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Cannot reply to a deleted message"
                );
            }

            message.setReplyTo(originalMessage);
        }

        Message savedMessage = messageRepository.save(message);

     // Create delivery/read receipts for other participants
     messageReceiptService.createReceiptsForMessage(savedMessage);

     // Create notifications for other conversation participants
     List<ConversationParticipant> participants =
             participantRepository.findByConversationId(conversationId);

     for (ConversationParticipant participant : participants) {

         User recipient = participant.getUser();

         // Do not notify the sender
         if (!recipient.getId().equals(sender.getId())) {

             String notificationContent =
                     sender.getUsername() + ": " + savedMessage.getContent();

             notificationService.createNotification(
                     recipient.getId(),
                     "MESSAGE",
                     notificationContent,
                     savedMessage.getId()
             );
         }
     }

     return new MessageResponse(savedMessage);
    }

 // Retrieve conversation messages
    @Transactional(readOnly = true)
    public List<MessageResponse> getConversationMessages(
            Long conversationId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        if (!conversationRepository.existsById(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Conversation not found"
            );
        }

        ConversationParticipant participant =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You cannot access this conversation"
                ));

        List<Message> messages;

        if (participant.getClearedAt() == null) {
            messages = messageRepository
                    .findByConversationIdOrderByCreatedAtAsc(conversationId);
        } else {
            messages = messageRepository
                    .findByConversationIdAndCreatedAtAfterOrderByCreatedAtAsc(
                            conversationId,
                            participant.getClearedAt()
                    );
        }

        return messages.stream()
                .map(MessageResponse::new)
                .toList();
    }

 // Clear conversation history for the logged-in user only
    public void clearConversationForUser(
            Long conversationId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        if (!conversationRepository.existsById(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Conversation not found"
            );
        }

        ConversationParticipant participant =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You cannot access this conversation"
                ));

        participant.setClearedAt(LocalDateTime.now());

        participantRepository.save(participant);
    }

 // Search messages within a conversation
    @Transactional(readOnly = true)
    public List<MessageResponse> searchMessages(
            Long conversationId,
            String searchText,
            String currentUserEmail) {

        if (searchText == null || searchText.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Search text cannot be empty"
            );
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        // Check conversation exists
        if (!conversationRepository.existsById(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Conversation not found"
            );
        }

        // Check conversation membership
        boolean isParticipant = participantRepository
                .existsByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this conversation"
            );
        }

        ConversationParticipant participant =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You cannot access this conversation"
                ));

        List<Message> messages;

        if (participant.getClearedAt() == null) {

            messages = messageRepository
                    .findByConversationIdAndContentContainingIgnoreCaseAndDeletedFalseOrderByCreatedAtDesc(
                            conversationId,
                            searchText.trim()
                    );

        } else {

            messages = messageRepository
                    .findByConversationIdAndContentContainingIgnoreCaseAndDeletedFalseAndCreatedAtAfterOrderByCreatedAtDesc(
                            conversationId,
                            searchText.trim(),
                            participant.getClearedAt()
                    );
        }

        return messages.stream()
                .map(MessageResponse::new)
                .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadMessageCount(
            Long conversationId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        if (!conversationRepository.existsById(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Conversation not found"
            );
        }

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this conversation"
            );
        }

        return messageReceiptRepository.countUnreadMessages(
                conversationId,
                currentUser.getId()
        );
    }

    // Edit a message
    public MessageResponse editMessage(
            Long messageId,
            String newContent,
            String currentUserEmail) {

        if (newContent == null || newContent.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Message content cannot be empty"
            );
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"
                ));

        // Only sender can edit their message
        if (!message.getSender().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only edit your own messages"
            );
        }

        if (message.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Deleted messages cannot be edited"
            );
        }

        message.setContent(newContent.trim());
        message.setEdited(true);

        Message updatedMessage = messageRepository.save(message);

        return new MessageResponse(updatedMessage);
    }

    // Delete a message (soft delete)
    public void deleteMessage(
            Long messageId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"
                ));

        // Only sender can delete their message
        if (!message.getSender().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only delete your own messages"
            );
        }

        message.setDeleted(true);
        message.setContent("This message was deleted");

        messageRepository.save(message);
    }


    // Forward an existing message to another conversation
    public MessageResponse forwardMessage(
            Long messageId,
            ForwardMessageRequest request,
            String currentUserEmail) {

        if (request == null || request.getTargetConversationId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Target conversation ID is required"
            );
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        // Find the original message
        Message originalMessage = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"
                ));

        if (originalMessage.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Deleted messages cannot be forwarded"
            );
        }

        // Verify sender belongs to the original conversation
        Long sourceConversationId =
                originalMessage.getConversation().getId();

        boolean isSourceMember =
                participantRepository.existsByConversationIdAndUserId(
                        sourceConversationId,
                        currentUser.getId()
                );

        if (!isSourceMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot forward this message"
            );
        }

        // Find destination conversation
        Long targetConversationId = request.getTargetConversationId();

        Conversation targetConversation = conversationRepository
                .findById(targetConversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Target conversation not found"
                ));

        // Verify sender belongs to destination conversation
        boolean isTargetMember =
                participantRepository.existsByConversationIdAndUserId(
                        targetConversationId,
                        currentUser.getId()
                );

        if (!isTargetMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of the destination conversation"
            );
        }

        // Create a new forwarded message
        Message forwardedMessage = new Message();

        forwardedMessage.setContent(originalMessage.getContent());
        forwardedMessage.setSender(currentUser);
        forwardedMessage.setConversation(targetConversation);
        forwardedMessage.setForwarded(true);

        // Preserve the original author when forwarding an already-forwarded message
        forwardedMessage.setForwardedFromMessageId(
                originalMessage.isForwarded()
                        ? originalMessage.getForwardedFromMessageId()
                        : originalMessage.getId()
        );

        forwardedMessage.setForwardedFromUsername(
                originalMessage.isForwarded()
                        ? originalMessage.getForwardedFromUsername()
                        : originalMessage.getSender().getUsername()
        );

        // Copy attachment records while reusing the existing stored files
        for (MessageAttachment originalAttachment :
                originalMessage.getAttachments()) {

            MessageAttachment copiedAttachment = new MessageAttachment();

            copiedAttachment.setMessage(forwardedMessage);
            copiedAttachment.setStoredFilename(
                    originalAttachment.getStoredFilename()
            );
            copiedAttachment.setOriginalFilename(
                    originalAttachment.getOriginalFilename()
            );
            copiedAttachment.setContentType(
                    originalAttachment.getContentType()
            );
            copiedAttachment.setSize(originalAttachment.getSize());

            forwardedMessage.getAttachments().add(copiedAttachment);
        }

        // Save forwarded message and its attachments
        Message savedMessage = messageRepository.save(forwardedMessage);

        // Create delivery/read receipts
        messageReceiptService.createReceiptsForMessage(savedMessage);

     // Create notifications for forwarded messages
        List<ConversationParticipant> participants =
                participantRepository.findByConversationId(targetConversationId);

        for (ConversationParticipant participant : participants) {

            User recipient = participant.getUser();

            // Do not notify the sender
            if (!recipient.getId().equals(currentUser.getId())) {

                String notificationContent =
                        currentUser.getUsername() + ": " + savedMessage.getContent();

                notificationService.createNotification(
                        recipient.getId(),
                        "MESSAGE",
                        notificationContent,
                        savedMessage.getId()
                );
            }
        }

        return new MessageResponse(savedMessage);
    }


 // Upload an attachment as a chat message
    public MessageResponse uploadAttachment(
            Long conversationId,
            MultipartFile file,
            String currentUserEmail) {

        if (conversationId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Conversation ID is required"
            );
        }

        User sender = userService.getUserByEmail(currentUserEmail);

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        boolean isParticipant = participantRepository
                .existsByConversationIdAndUserId(
                        conversationId,
                        sender.getId()
                );
        System.out.println("========== ATTACHMENT DEBUG ==========");
        System.out.println("Current user email: " + currentUserEmail);
        System.out.println("Resolved sender ID: " + sender.getId());
        System.out.println("Conversation ID: " + conversationId);
        System.out.println("Is participant: " + isParticipant);
        System.out.println("======================================");

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a participant in this conversation"
            );
        }

        System.out.println("STEP 1: Before file storage");

        FileStorageService.StoredFile storedFile =
                fileStorageService.storeFile(file);

        System.out.println("STEP 2: File stored successfully");



        Message message = new Message();
        message.setContent("📎 " + storedFile.originalFilename());
        message.setSender(sender);
        message.setConversation(conversation);

        Message savedMessage = messageRepository.save(message);

        System.out.println("STEP 3: Message saved successfully");

        MessageAttachment attachment = new MessageAttachment();
        attachment.setMessage(savedMessage);
        attachment.setStoredFilename(storedFile.storedFilename());
        attachment.setOriginalFilename(storedFile.originalFilename());
        attachment.setContentType(storedFile.contentType());
        attachment.setSize(storedFile.size());

        attachmentRepository.save(attachment);

        System.out.println("STEP 4: Attachment saved successfully");

        savedMessage.getAttachments().add(attachment);

        messageReceiptService.createReceiptsForMessage(savedMessage);
        System.out.println("STEP 5: Receipts created successfully");
     // Create notifications for attachment messages
        List<ConversationParticipant> participants =
                participantRepository.findByConversationId(conversationId);

        for (ConversationParticipant participant : participants) {

            User recipient = participant.getUser();

            // Do not notify the sender
            if (!recipient.getId().equals(sender.getId())) {

                String notificationContent =
                        sender.getUsername() + " sent an attachment: "
                        + storedFile.originalFilename();

                notificationService.createNotification(
                        recipient.getId(),
                        "MESSAGE",
                        notificationContent,
                        savedMessage.getId()
                );
            }
        }

        return new MessageResponse(savedMessage);
    }

 // Find an attachment and verify conversation membership
    @Transactional(readOnly = true)
    public MessageAttachment getAttachmentForDownload(
            Long attachmentId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        MessageAttachment attachment = attachmentRepository
                .findById(attachmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Attachment not found"
                ));

        Long conversationId = attachment.getMessage()
                .getConversation()
                .getId();

        boolean isParticipant = participantRepository
                .existsByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot download this attachment"
            );
        }

        return attachment;
    }


    // Pin a message
    public MessageResponse pinMessage(
            Long messageId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"
                ));

        Long conversationId = message.getConversation().getId();

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot pin messages in this conversation"
            );
        }

        if (message.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Deleted messages cannot be pinned"
            );
        }

        message.setPinned(true);

        Message savedMessage = messageRepository.save(message);

        return new MessageResponse(savedMessage);
    }

    // Unpin a message
    public MessageResponse unpinMessage(
            Long messageId,
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);

        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Message not found"
                ));

        Long conversationId = message.getConversation().getId();

        boolean isParticipant =
                participantRepository.existsByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                );

        if (!isParticipant) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot unpin messages in this conversation"
            );
        }

        message.setPinned(false);

        Message savedMessage = messageRepository.save(message);

        return new MessageResponse(savedMessage);
    }

}

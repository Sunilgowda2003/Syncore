package com.connectnow.controller;

import java.util.List;
import java.util.Map;
import com.connectnow.dto.ForwardMessageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.connectnow.dto.MessageResponse;
import com.connectnow.dto.SendMessageRequest;
import com.connectnow.service.MessageService;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.entity.MessageAttachment;
import com.connectnow.service.FileStorageService;

@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private final MessageService messageService;
    private final SimpMessagingTemplate messagingTemplate;
    private final FileStorageService fileStorageService;

    public MessageController(
            MessageService messageService,
            SimpMessagingTemplate messagingTemplate,
            FileStorageService fileStorageService) {

        this.messageService = messageService;
        this.messagingTemplate = messagingTemplate;
        this.fileStorageService = fileStorageService;
    }

    // Send a message
    @PostMapping
    public ResponseEntity<MessageResponse> sendMessage(
            @RequestBody SendMessageRequest request,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        MessageResponse response = messageService.sendMessage(
                request,
                currentUserEmail
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Get messages of a conversation
    @GetMapping("/conversation/{conversationId}")
    public ResponseEntity<List<MessageResponse>> getConversationMessages(
            @PathVariable Long conversationId,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        List<MessageResponse> messages =
                messageService.getConversationMessages(
                        conversationId,
                        currentUserEmail
                );

        return ResponseEntity.ok(messages);
    }

 // Clear conversation history for the logged-in user only
    @DeleteMapping("/conversation/{conversationId}/clear")
    public ResponseEntity<Void> clearConversation(
            @PathVariable Long conversationId,
            Authentication authentication) {

        messageService.clearConversationForUser(
                conversationId,
                authentication.getName()
        );

        return ResponseEntity.noContent().build();
    }

    // Search messages within a conversation
    @GetMapping("/conversation/{conversationId}/search")
    public ResponseEntity<List<MessageResponse>> searchMessages(
            @PathVariable Long conversationId,
            @RequestParam("query") String query,
            Authentication authentication) {

        List<MessageResponse> results = messageService.searchMessages(
                conversationId,
                query,
                authentication.getName()
        );

        return ResponseEntity.ok(results);
    }

 // Get unread message count for a conversation
    @GetMapping("/conversation/{conversationId}/unread-count")
    public ResponseEntity<Long> getUnreadMessageCount(
            @PathVariable Long conversationId,
            Authentication authentication) {

        long unreadCount = messageService.getUnreadMessageCount(
                conversationId,
                authentication.getName()
        );

        return ResponseEntity.ok(unreadCount);
    }

    // Edit a message
    @PutMapping("/{messageId}")
    public ResponseEntity<MessageResponse> editMessage(
            @PathVariable Long messageId,
            @RequestBody SendMessageRequest request,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        MessageResponse response = messageService.editMessage(
                messageId,
                request.getContent(),
                currentUserEmail
        );

        return ResponseEntity.ok(response);
    }

    // Delete a message
    @DeleteMapping("/{messageId}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable Long messageId,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        messageService.deleteMessage(
                messageId,
                currentUserEmail
        );

        return ResponseEntity.noContent().build();
    }

 // Forward a message to another conversation
    @PostMapping("/{messageId}/forward")
    public ResponseEntity<MessageResponse> forwardMessage(
            @PathVariable Long messageId,
            @RequestBody ForwardMessageRequest request,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        MessageResponse response = messageService.forwardMessage(
                messageId,
                request,
                currentUserEmail
        );

        // Broadcast forwarded message to destination conversation
        messagingTemplate.convertAndSend(
                "/topic/conversation/" + response.getConversationId(),
                response
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }


    // Pin a message
    @PutMapping("/{messageId}/pin")
    public ResponseEntity<MessageResponse> pinMessage(
            @PathVariable Long messageId,
            Authentication authentication) {

        MessageResponse response = messageService.pinMessage(
                messageId,
                authentication.getName()
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + response.getConversationId(),
                (Object) Map.<String, Object>of(
                        "type", "MESSAGE_PINNED",
                        "conversationId", response.getConversationId(),
                        "messageId", messageId,
                        "pinned", true
                )
        );

        return ResponseEntity.ok(response);
    }

    // Unpin a message
    @PutMapping("/{messageId}/unpin")
    public ResponseEntity<MessageResponse> unpinMessage(
            @PathVariable Long messageId,
            Authentication authentication) {

        MessageResponse response = messageService.unpinMessage(
                messageId,
                authentication.getName()
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + response.getConversationId(),
                (Object) Map.<String, Object>of(
                        "type", "MESSAGE_UNPINNED",
                        "conversationId", response.getConversationId(),
                        "messageId", messageId,
                        "pinned", false
                )
        );

        return ResponseEntity.ok(response);
    }


 // Upload and broadcast a chat attachment
    @PostMapping(
            value = "/attachments",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<MessageResponse> uploadAttachment(
            @RequestParam("conversationId") Long conversationId,
            @RequestParam("file") MultipartFile file,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        MessageResponse response = messageService.uploadAttachment(
                conversationId,
                file,
                currentUserEmail
        );

        messagingTemplate.convertAndSend(
                "/topic/conversation/" + response.getConversationId(),
                response
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

 // Download a chat attachment
    @GetMapping("/attachments/{attachmentId}/download")
    public ResponseEntity<Resource> downloadAttachment(
            @PathVariable Long attachmentId,
            Authentication authentication) {

        MessageAttachment attachment =
                messageService.getAttachmentForDownload(
                        attachmentId,
                        authentication.getName()
                );

        try {
            Path filePath = fileStorageService.getFilePath(
                    attachment.getStoredFilename()
            );

            if (!Files.exists(filePath)) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "File not found on server"
                );
            }

            Resource resource = new UrlResource(filePath.toUri());

            String contentType = attachment.getContentType();

            MediaType mediaType = MediaType.parseMediaType(contentType);

            ContentDisposition disposition = ContentDisposition
                    .attachment()
                    .filename(attachment.getOriginalFilename())
                    .build();

            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(
                            HttpHeaders.CONTENT_DISPOSITION,
                            disposition.toString()
                    )
                    .body(resource);

        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to download attachment"
            );
        }
    }
}
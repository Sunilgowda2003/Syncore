
package com.connectnow.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.connectnow.dto.MessageReceiptResponse;
import com.connectnow.service.MessageReceiptService;

@RestController
@RequestMapping("/api")
public class MessageReceiptController {

    private final MessageReceiptService receiptService;

    public MessageReceiptController(MessageReceiptService receiptService) {
        this.receiptService = receiptService;
    }

    // Mark a message as delivered
    @PutMapping("/messages/{messageId}/delivered")
    public ResponseEntity<Void> markDelivered(
            @PathVariable Long messageId,
            Principal principal) {

        receiptService.markDelivered(messageId, principal.getName());

        return ResponseEntity.noContent().build();
    }

    // Mark all messages in a conversation as read
    @PutMapping("/conversations/{conversationId}/read")
    public ResponseEntity<Void> markConversationAsRead(
            @PathVariable Long conversationId,
            Principal principal) {

        receiptService.markConversationAsRead(
                conversationId,
                principal.getName()
        );

        return ResponseEntity.noContent().build();
    }

    // Get receipts for a message
    @GetMapping("/messages/{messageId}/receipts")
    public ResponseEntity<List<MessageReceiptResponse>> getMessageReceipts(
            @PathVariable Long messageId,
            Principal principal) {

        List<MessageReceiptResponse> receipts =
                receiptService.getMessageReceipts(
                        messageId,
                        principal.getName()
                );

        return ResponseEntity.ok(receipts);
    }

    @GetMapping("/conversation/{conversationId}")
    public ResponseEntity<List<MessageReceiptResponse>> getConversationReceipts(
            @PathVariable Long conversationId,
            Authentication authentication) {

        List<MessageReceiptResponse> receipts =
                receiptService.getConversationReceipts(
                        conversationId,
                        authentication.getName()
                );

        return ResponseEntity.ok(receipts);
    }
}


package com.connectnow.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.connectnow.dto.ReactionRequest;
import com.connectnow.dto.ReactionResponse;
import com.connectnow.service.MessageReactionService;

@RestController
@RequestMapping("/api/reactions")
public class MessageReactionController {

    private final MessageReactionService reactionService;

    public MessageReactionController(
            MessageReactionService reactionService) {
        this.reactionService = reactionService;
    }

    // ADD REACTION
    @PostMapping
    public ResponseEntity<ReactionResponse> addReaction(
            @RequestBody ReactionRequest request,
            Principal principal) {

        ReactionResponse response = reactionService.addReaction(
                request,
                principal.getName());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(response);
    }

    // REMOVE REACTION
    @DeleteMapping
    public ResponseEntity<Void> removeReaction(
            @RequestParam Long messageId,
            @RequestParam String emoji,
            Principal principal) {

        reactionService.removeReaction(
                messageId,
                emoji,
                principal.getName());

        return ResponseEntity.noContent().build();
    }

    // GET REACTIONS FOR A MESSAGE
    @GetMapping("/{messageId}")
    public ResponseEntity<List<ReactionResponse>> getMessageReactions(
            @PathVariable Long messageId,
            Principal principal) {

        List<ReactionResponse> reactions =
                reactionService.getMessageReactions(
                        messageId,
                        principal.getName());

        return ResponseEntity.ok(reactions);
    }
}


package com.connectnow.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.connectnow.service.StarredMessageService;

import java.util.List;
import com.connectnow.entity.StarredMessage;
import org.springframework.web.bind.annotation.GetMapping;
import com.connectnow.dto.StarredMessageResponse;

@RestController
@RequestMapping("/api/starred-messages")
public class StarredMessageController {

    private final StarredMessageService starredMessageService;

    public StarredMessageController(
            StarredMessageService starredMessageService) {
        this.starredMessageService = starredMessageService;
    }

    @PostMapping("/{messageId}")
    public ResponseEntity<String> starMessage(
            @PathVariable Long messageId,
            Authentication authentication) {

        starredMessageService.starMessage(
                messageId,
                authentication.getName()
        );

        return ResponseEntity.ok("Message starred successfully");
    }

    @DeleteMapping("/{messageId}")
    public ResponseEntity<String> unstarMessage(
            @PathVariable Long messageId,
            Authentication authentication) {

        starredMessageService.unstarMessage(
                messageId,
                authentication.getName()
        );

        return ResponseEntity.ok("Message unstarred successfully");
    }

    @GetMapping
    public ResponseEntity<List<StarredMessageResponse>> getStarredMessages(
            Authentication authentication) {

        List<StarredMessageResponse> starredMessages =
                starredMessageService.getStarredMessages(
                        authentication.getName()
                );

        return ResponseEntity.ok(starredMessages);
    }
}

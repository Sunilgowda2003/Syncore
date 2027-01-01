package com.connectnow.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import com.connectnow.dto.ConversationParticipantResponse;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;

import com.connectnow.service.GroupInvitationService;
import com.connectnow.dto.GroupInvitationResponse;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.connectnow.dto.ConversationResponse;
import com.connectnow.dto.CreateConversationRequest;
import com.connectnow.service.ConversationService;
import com.connectnow.service.FileStorageService;
import com.connectnow.dto.AddGroupMembersRequest;
import org.springframework.web.server.ResponseStatusException;
import com.connectnow.dto.UpdateGroupDetailsRequest;


@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final ConversationService conversationService;
    private final FileStorageService fileStorageService;
    private final GroupInvitationService groupInvitationService;

    public ConversationController(
            ConversationService conversationService,
            FileStorageService fileStorageService,
            GroupInvitationService groupInvitationService) {

        this.conversationService = conversationService;
        this.fileStorageService = fileStorageService;
        this.groupInvitationService = groupInvitationService;
    }

    // Create a new conversation
    @PostMapping
    public ResponseEntity<ConversationResponse> createConversation(
            @RequestBody CreateConversationRequest request,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        ConversationResponse response =
                conversationService.createConversation(
                        request,
                        currentUserEmail
                );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Get all conversations of logged-in user
    @GetMapping
    public ResponseEntity<List<ConversationResponse>> getMyConversations(
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        List<ConversationResponse> conversations =
                conversationService.getMyConversations(currentUserEmail);

        return ResponseEntity.ok(conversations);
    }

 // Get all members of a group conversation
    @GetMapping("/{conversationId}/members")
    public ResponseEntity<List<ConversationParticipantResponse>> getGroupMembers(
            @PathVariable Long conversationId,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        List<ConversationParticipantResponse> members =
                conversationService.getGroupMembers(
                        conversationId,
                        currentUserEmail
                );

        return ResponseEntity.ok(members);
    }

 // Add members to a group conversation
    @PostMapping("/{conversationId}/members")
    public ResponseEntity<List<ConversationParticipantResponse>> addGroupMembers(
            @PathVariable Long conversationId,
            @RequestBody AddGroupMembersRequest request,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        List<ConversationParticipantResponse> members =
                conversationService.addGroupMembers(
                        conversationId,
                        request,
                        currentUserEmail
                );

        return ResponseEntity.ok(members);
    }

 // Remove a member from a group conversation
    @DeleteMapping("/{conversationId}/members/{userId}")
    public ResponseEntity<List<ConversationParticipantResponse>> removeGroupMember(
            @PathVariable Long conversationId,
            @PathVariable Long userId,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        List<ConversationParticipantResponse> members =
                conversationService.removeGroupMember(
                        conversationId,
                        userId,
                        currentUserEmail
                );

        return ResponseEntity.ok(members);
    }

    @DeleteMapping("/{conversationId}/leave")
    public ResponseEntity<?> leaveGroup(
            @PathVariable Long conversationId,
            Authentication authentication) {

        conversationService.leaveGroup(
                conversationId,
                authentication.getName()
        );

        return ResponseEntity.ok(
                Map.of("message", "You left the group successfully")
        );
    }

 // Create a group invitation link
    @PostMapping("/{conversationId}/invite-link")
    public ResponseEntity<GroupInvitationResponse> createGroupInvitation(
            @PathVariable Long conversationId,
            Authentication authentication) {

        GroupInvitationResponse response =
                groupInvitationService.createInvitation(
                        conversationId,
                        authentication.getName()
                );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

 // Join a group using an invitation link
    @PostMapping("/join/{token}")
    public ResponseEntity<?> joinGroupWithInvitation(
            @PathVariable String token,
            Authentication authentication) {

        groupInvitationService.joinGroup(
                token,
                authentication.getName()
        );

        return ResponseEntity.ok(
                Map.of("message", "You joined the group successfully")
        );
    }


 // Promote a group member to admin
    @PatchMapping("/{conversationId}/members/{userId}/role")
    public ResponseEntity<?> promoteGroupMember(
            @PathVariable Long conversationId,
            @PathVariable Long userId,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        try {
            List<ConversationParticipantResponse> members =
                    conversationService.promoteGroupMember(
                            conversationId,
                            userId,
                            currentUserEmail
                    );

            return ResponseEntity.ok(members);

        } catch (ResponseStatusException ex) {
            return ResponseEntity
                    .status(ex.getStatusCode())
                    .body(ex.getReason());
        }
    }

 // Update group name and description
    @PatchMapping("/{conversationId}/details")
    public ResponseEntity<?> updateGroupDetails(
            @PathVariable Long conversationId,
            @RequestBody UpdateGroupDetailsRequest request,
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        try {
            ConversationResponse response =
                    conversationService.updateGroupDetails(
                            conversationId,
                            request,
                            currentUserEmail
                    );

            return ResponseEntity.ok(response);

        } catch (ResponseStatusException ex) {
            return ResponseEntity
                    .status(ex.getStatusCode())
                    .body(ex.getReason());
        }
    }

 // Upload or change group photo
    @PostMapping(
            value = "/{conversationId}/photo",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ConversationResponse> updateGroupImage(
            @PathVariable Long conversationId,
            @RequestParam("file") MultipartFile file,
            Authentication authentication) {

        ConversationResponse response = conversationService.updateGroupImage(
                conversationId,
                file,
                authentication.getName()
        );

        return ResponseEntity.ok(response);
    }


    // Remove group photo
    @DeleteMapping("/{conversationId}/photo")
    public ResponseEntity<ConversationResponse> removeGroupImage(
            @PathVariable Long conversationId,
            Authentication authentication) {

        ConversationResponse response = conversationService.removeGroupImage(
                conversationId,
                authentication.getName()
        );

        return ResponseEntity.ok(response);
    }

 // Get group photo
    @GetMapping("/{conversationId}/photo")
    public ResponseEntity<Resource> getGroupImage(
            @PathVariable Long conversationId,
            Authentication authentication) {

        String filename = conversationService.getGroupImageFilename(
                conversationId,
                authentication.getName()
        );

        try {
            Path filePath = fileStorageService.getFilePath(filename);

            if (!Files.exists(filePath) || !Files.isRegularFile(filePath)) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Group photo file not found"
                );
            }

            Resource resource = new UrlResource(filePath.toUri());

            String contentType = Files.probeContentType(filePath);

            MediaType mediaType = contentType != null
                    ? MediaType.parseMediaType(contentType)
                    : MediaType.APPLICATION_OCTET_STREAM;

            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                    .body(resource);

        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to load group photo"
            );
        }
    }
}
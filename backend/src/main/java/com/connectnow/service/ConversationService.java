package com.connectnow.service;

import java.util.ArrayList;
import org.springframework.web.multipart.MultipartFile;
import com.connectnow.entity.GroupRole;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import com.connectnow.service.FileStorageService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.dto.ConversationResponse;
import com.connectnow.dto.CreateConversationRequest;
import com.connectnow.entity.Conversation;
import com.connectnow.entity.ConversationParticipant;
import com.connectnow.entity.ConversationType;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.ConversationRepository;
import com.connectnow.repository.UserRepository;
import com.connectnow.dto.ConversationParticipantResponse;
import com.connectnow.dto.AddGroupMembersRequest;
import com.connectnow.dto.UpdateGroupDetailsRequest;

@Service
@Transactional
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository participantRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final FileStorageService fileStorageService;

    public ConversationService(
            ConversationRepository conversationRepository,
            ConversationParticipantRepository participantRepository,
            UserRepository userRepository,
            UserService userService,
            FileStorageService fileStorageService) {

        this.conversationRepository = conversationRepository;
        this.participantRepository = participantRepository;
        this.userRepository = userRepository;
        this.userService = userService;
        this.fileStorageService = fileStorageService;
    }

    // Create a new conversation
    public ConversationResponse createConversation(
            CreateConversationRequest request,
            String currentUserEmail) {

        if (request == null || request.getType() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Conversation type is required"
            );
        }

        if (request.getParticipantIds() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Participant IDs are required"
            );
        }

        User creator = userService.getUserByEmail(currentUserEmail);

        // Remove duplicate IDs while preserving their order
        Set<Long> participantIds =
                new LinkedHashSet<>(request.getParticipantIds());

        if (participantIds.contains(null)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Participant IDs cannot contain null"
            );
        }

        if (participantIds.contains(creator.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Creator should not be included in participant IDs"
            );
        }

        // Validate conversation type
        if (request.getType() == ConversationType.DIRECT
                && participantIds.size() != 1) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Direct conversation requires exactly one other participant"
            );
        }

        if (request.getType() == ConversationType.GROUP
                && participantIds.size() < 2) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group conversation requires at least two other participants"
            );
        }

        // Group name validation
        if (request.getType() == ConversationType.GROUP
                && (request.getName() == null
                || request.getName().isBlank())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group conversation name is required"
            );
        }

        // Create conversation
        Conversation conversation = new Conversation();

        conversation.setType(request.getType());
        conversation.setCreatedBy(creator);

        if (request.getType() == ConversationType.GROUP) {
            conversation.setName(request.getName().trim());
        }

     // Automatically add the creator as ADMIN in groups
        ConversationParticipant creatorParticipant =
                new ConversationParticipant();

        creatorParticipant.setUser(creator);

        if (request.getType() == ConversationType.GROUP) {
            creatorParticipant.setRole(GroupRole.ADMIN);
        }

        conversation.addParticipant(creatorParticipant);

        // Add remaining participants
        for (Long participantId : participantIds) {

            User participant = userRepository.findById(participantId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "User not found with ID: " + participantId
                    ));

            ConversationParticipant newParticipant =
                    new ConversationParticipant();

            newParticipant.setUser(participant);
            conversation.addParticipant(newParticipant);
        }

        Conversation savedConversation =
                conversationRepository.save(conversation);

        return new ConversationResponse(
                savedConversation,
                creator.getId()
        );
    }

    // Get all conversations of the logged-in user
    @Transactional(readOnly = true)
    public List<ConversationResponse> getMyConversations(
            String currentUserEmail) {

        User currentUser = userService.getUserByEmail(currentUserEmail);



        List<ConversationParticipant> memberships =
                participantRepository.findByUserId(currentUser.getId());

        List<ConversationResponse> conversations = new ArrayList<>();

        for (ConversationParticipant membership : memberships) {
            conversations.add(
                    new ConversationResponse(
                            membership.getConversation(),
                            currentUser.getId()
                    )
            );
        }

        return conversations;
    }

 // Get all members of a group conversation
    @Transactional(readOnly = true)
    public List<ConversationParticipantResponse> getGroupMembers(
            Long conversationId,
            String currentUserEmail) {

        // Find conversation
        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        // Ensure it is a group conversation
        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This conversation is not a group"
            );
        }

        // Get logged-in user
        User currentUser = userService.getUserByEmail(currentUserEmail);

        // Verify group membership
        boolean isMember =
                participantRepository.existsByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                );

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of this group"
            );
        }

        // Return group members
        return participantRepository.findByConversationId(conversationId)
        .stream()
        .map(participant ->
                new ConversationParticipantResponse(
                        participant,
                        participant.getUser().getId().equals(currentUser.getId())
                )
        )
        .toList();
    }

 // Add members to a group conversation
    public List<ConversationParticipantResponse> addGroupMembers(
            Long conversationId,
            AddGroupMembersRequest request,
            String currentUserEmail) {

        // Validate request
        if (request == null || request.getUserIds() == null
                || request.getUserIds().isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User IDs are required"
            );
        }

        Set<Long> userIds = new LinkedHashSet<>(request.getUserIds());

        if (userIds.contains(null)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User IDs cannot contain null"
            );
        }

        // Find conversation
        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        // Ensure it is a group
        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Members can only be added to group conversations"
            );
        }

        // Get current user
        User currentUser = userService.getUserByEmail(currentUserEmail);

        // Verify admin permission
        ConversationParticipant currentMembership =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You are not a member of this group"
                ));



        if (currentMembership.getRole() != GroupRole.ADMIN) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only group admins can add members"
            );
        }

        // Validate and add new members
        for (Long userId : userIds) {

            if (participantRepository.existsByConversationIdAndUserId(
                    conversationId, userId)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "User " + userId + " is already a group member"
                );
            }

            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "User not found with ID: " + userId
                    ));

            ConversationParticipant participant =
                    new ConversationParticipant();

            participant.setUser(user);
            participant.setRole(GroupRole.MEMBER);

            conversation.addParticipant(participant);
        }

        conversationRepository.save(conversation);

        return participantRepository.findByConversationId(conversationId)
                .stream()
                .map(participant ->
                        new ConversationParticipantResponse(
                                participant,
                                participant.getUser().getId().equals(currentUser.getId())
                        )
                )
                .toList();
    }

 // Remove a member from a group conversation
    public List<ConversationParticipantResponse> removeGroupMember(
            Long conversationId,
            Long userId,
            String currentUserEmail) {

        // Find conversation
        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        // Ensure it is a group
        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Members can only be removed from group conversations"
            );
        }

        // Get current user
        User currentUser = userService.getUserByEmail(currentUserEmail);

        // Verify admin permission
        ConversationParticipant currentMembership =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You are not a member of this group"
                ));

        if (currentMembership.getRole() != GroupRole.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only group admins can remove members"
            );
        }

        // Find target member
        ConversationParticipant targetMembership =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        userId
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found in this group"
                ));



        // Protect the original group creator
        if (conversation.getCreatedBy().getId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "The group creator cannot be removed"
            );
        }

        // Only the creator can remove another admin
        if (targetMembership.getRole() == GroupRole.ADMIN
                && !conversation.getCreatedBy().getId()
                        .equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the group creator can remove another admin"
            );
        }

        // Remove member
        participantRepository.delete(targetMembership);

        // Return updated member list
        return participantRepository.findByConversationId(conversationId)
                .stream()
                .map(participant ->
                        new ConversationParticipantResponse(
                                participant,
                                participant.getUser().getId().equals(currentUser.getId())
                        )
                )
                .toList();
    }

 // Allow the logged-in user to leave a group
    public void leaveGroup(
            Long conversationId,
            String currentUserEmail) {

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You can only leave group conversations"
            );
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        ConversationParticipant membership =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        currentUser.getId()
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You are not a member of this group"
                ));

        if (conversation.getCreatedBy().getId()
                .equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "The group creator must transfer ownership or delete the group before leaving"
            );
        }

        participantRepository.delete(membership);
    }

 // Promote a group member to admin
    public List<ConversationParticipantResponse> promoteGroupMember(
            Long conversationId,
            Long userId,
            String currentUserEmail) {

        // Find conversation
        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        // Ensure it is a group
        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only group members can be promoted"
            );
        }

        // Get current user
        User currentUser = userService.getUserByEmail(currentUserEmail);


        // Only the original group creator can promote members
        if (!conversation.getCreatedBy().getId()
                .equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the group creator can promote members"
            );
        }

        // Verify target is a group member
        ConversationParticipant targetMembership =
                participantRepository.findByConversationIdAndUserId(
                        conversationId,
                        userId
                ).orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found in this group"
                ));



        // Prevent promoting an existing admin
        if (targetMembership.getRole() == GroupRole.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This member is already an admin"
            );
        }

        // Promote member
        targetMembership.setRole(GroupRole.ADMIN);

        participantRepository.save(targetMembership);

        // Return updated members
        return participantRepository.findByConversationId(conversationId)
                .stream()
                .map(participant ->
                        new ConversationParticipantResponse(
                                participant,
                                participant.getUser().getId().equals(currentUser.getId())
                        )
                )
                .toList();
    }

 // Update group name and description
    public ConversationResponse updateGroupDetails(
            Long conversationId,
            UpdateGroupDetailsRequest request,
            String currentUserEmail) {

        // Validate request
        if (request == null
                || (request.getName() == null
                && request.getDescription() == null)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least one group detail must be provided"
            );
        }

        // Find conversation
        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        // Ensure it is a group
        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only group details can be updated"
            );
        }

        // Get current user
        User currentUser = userService.getUserByEmail(currentUserEmail);

        // Only the original group creator can update details
        if (!conversation.getCreatedBy().getId()
                .equals(currentUser.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the group creator can update group details"
            );
        }

        // Validate and update group name if provided
        if (request.getName() != null) {

            if (request.getName().isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Group name cannot be empty"
                );
            }

            if (request.getName().trim().length() > 100) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Group name cannot exceed 100 characters"
                );
            }

            conversation.setName(request.getName().trim());
        }

        // Validate and update description if provided
        if (request.getDescription() != null) {

            if (request.getDescription().length() > 500) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Group description cannot exceed 500 characters"
                );
            }

            conversation.setDescription(request.getDescription().trim());
        }

        // Save updated conversation
        Conversation updatedConversation =
                conversationRepository.save(conversation);

        return new ConversationResponse(updatedConversation);
    }

 // Upload or change group photo
    public ConversationResponse updateGroupImage(
            Long conversationId,
            MultipartFile file,
            String currentUserEmail) {

        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Conversation not found"));

        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "This is not a group conversation");
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        if (!conversation.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the group creator can change the group photo");
        }

        String oldFilename = conversation.getGroupImage();

        FileStorageService.StoredFile storedFile =
                fileStorageService.storeProfileImage(file);

        try {
            conversation.setGroupImage(storedFile.storedFilename());

            Conversation updatedConversation =
                    conversationRepository.save(conversation);

            if (oldFilename != null && !oldFilename.isBlank()) {
                fileStorageService.deleteProfileImage(oldFilename);
            }

            return new ConversationResponse(updatedConversation);

        } catch (RuntimeException exception) {
            fileStorageService.deleteProfileImage(storedFile.storedFilename());
            throw exception;
        }
    }


    // Remove group photo
    public ConversationResponse removeGroupImage(
            Long conversationId,
            String currentUserEmail) {

        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Conversation not found"));

        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "This is not a group conversation");
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        if (!conversation.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the group creator can remove the group photo");
        }

        String oldFilename = conversation.getGroupImage();

        if (oldFilename == null || oldFilename.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Group photo not found");
        }

        conversation.setGroupImage(null);

        Conversation updatedConversation =
                conversationRepository.save(conversation);

        fileStorageService.deleteProfileImage(oldFilename);

        return new ConversationResponse(updatedConversation);
    }

 // Get group photo filename
    @Transactional(readOnly = true)
    public String getGroupImageFilename(
            Long conversationId,
            String currentUserEmail) {

        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Conversation not found"));

        if (conversation.getType() != ConversationType.GROUP) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "This is not a group conversation");
        }

        User currentUser = userService.getUserByEmail(currentUserEmail);

        boolean isMember = participantRepository
                .existsByConversationIdAndUserId(
                        conversationId, currentUser.getId());
        System.out.println("GROUP PHOTO DEBUG");
        System.out.println("Conversation ID: " + conversationId);
        System.out.println("Current User ID: " + currentUser.getId());
        System.out.println("Is Group Member: " + isMember);

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of this group");
        }

        String filename = conversation.getGroupImage();

        if (filename == null || filename.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Group photo not found");
        }

        return filename;
    }
}
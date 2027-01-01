
package com.connectnow.service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.dto.GroupInvitationResponse;
import com.connectnow.entity.Conversation;
import com.connectnow.entity.ConversationParticipant;
import com.connectnow.entity.GroupInvitation;
import com.connectnow.entity.GroupRole;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationRepository;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.GroupInvitationRepository;
import com.connectnow.repository.UserRepository;

@Service
public class GroupInvitationService {

    private final GroupInvitationRepository invitationRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository participantRepository;
    private final UserRepository userRepository;

    private static final SecureRandom RANDOM = new SecureRandom();

    public GroupInvitationService(
            GroupInvitationRepository invitationRepository,
            ConversationRepository conversationRepository,
            ConversationParticipantRepository participantRepository,
            UserRepository userRepository) {

        this.invitationRepository = invitationRepository;
        this.conversationRepository = conversationRepository;
        this.participantRepository = participantRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public GroupInvitationResponse createInvitation(
            Long conversationId,
            String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "User not found"));

        Conversation conversation = conversationRepository
                .findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Group not found"));

        if (conversation.getType().name().equals("GROUP") == false) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Not a group conversation");
        }

        boolean isMember = participantRepository
                .findByConversationIdAndUserId(
                        conversationId, user.getId()).isPresent();

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only group members can create invitation links");
        }

        String token;
        do {
            byte[] bytes = new byte[32];
            RANDOM.nextBytes(bytes);
            token = Base64.getUrlEncoder()
                    .withoutPadding().encodeToString(bytes);
        } while (invitationRepository.existsByToken(token));

        LocalDateTime expiresAt = LocalDateTime.now().plusDays(7);

        GroupInvitation invitation = new GroupInvitation();
        invitation.setToken(token);
        invitation.setConversation(conversation);
        invitation.setCreatedBy(user);
        invitation.setExpiresAt(expiresAt);

        invitationRepository.save(invitation);

        String frontendUrl = System.getenv().getOrDefault(
                "FRONTEND_URL",
                "http://localhost:5173"
        );

        String inviteUrl = frontendUrl.replaceAll("/+$", "")
                + "/join/" + token;

        return new GroupInvitationResponse(
                token, inviteUrl, expiresAt);
    }

    @Transactional
    public void joinGroup(String token, String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "User not found"
                ));

        GroupInvitation invitation = invitationRepository
                .findByToken(token)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Invalid invitation link"
                ));

        if (!invitation.isActive()
                || invitation.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(
                    HttpStatus.GONE,
                    "This invitation link has expired"
            );
        }

        Conversation conversation = invitation.getConversation();

        boolean alreadyMember = participantRepository
                .findByConversationIdAndUserId(
                        conversation.getId(),
                        user.getId()
                )
                .isPresent();

        if (alreadyMember) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You are already a member of this group"
            );
        }

        ConversationParticipant participant =
                new ConversationParticipant();

        participant.setConversation(conversation);
        participant.setUser(user);
        participant.setRole(GroupRole.MEMBER);

        participantRepository.save(participant);
    }
}

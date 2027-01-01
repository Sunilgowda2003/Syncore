
package com.connectnow.controller;

import java.security.Principal;
import java.util.Set;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import com.connectnow.dto.CallSignalRequest;
import com.connectnow.entity.Conversation;
import com.connectnow.entity.ConversationParticipant;
import com.connectnow.entity.User;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.repository.UserRepository;
import org.springframework.transaction.annotation.Transactional;

@Controller
public class CallController {

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "INVITE",
            "ACCEPT",
            "REJECT",
            "OFFER",
            "ANSWER",
            "ICE_CANDIDATE",
            "CAMERA_STATE",
            "SCREEN_SHARE_STATE",
            "END"
    );

    private final SimpMessagingTemplate messagingTemplate;
    private final UserRepository userRepository;
    private final ConversationParticipantRepository participantRepository;

    public CallController(
            SimpMessagingTemplate messagingTemplate,
            UserRepository userRepository,
            ConversationParticipantRepository participantRepository) {

        this.messagingTemplate = messagingTemplate;
        this.userRepository = userRepository;
        this.participantRepository = participantRepository;
    }

    @MessageMapping("/calls.signal")
    @Transactional
    public void handleCallSignal(
            CallSignalRequest request,
            Principal principal) {

        if (principal == null || request == null) {
            return;
        }

        if (request.getConversationId() == null
                || request.getTargetUserId() == null
                || request.getType() == null
                || !ALLOWED_TYPES.contains(request.getType())) {
            return;
        }

        User sender = userRepository.findByEmail(principal.getName())
                .orElse(null);

        if (sender == null) {
            return;
        }

        if (sender.getId().equals(request.getTargetUserId())) {
            return;
        }

        ConversationParticipant senderMembership =
                participantRepository
                        .findByConversationIdAndUserId(
                                request.getConversationId(),
                                sender.getId())
                        .orElse(null);

        if (senderMembership == null) {
            return;
        }

        Conversation conversation = senderMembership.getConversation();

        if (conversation.getType() !=
                com.connectnow.entity.ConversationType.DIRECT) {
            return;
        }

        ConversationParticipant targetMembership =
                participantRepository
                        .findByConversationIdAndUserId(
                                request.getConversationId(),
                                request.getTargetUserId())
                        .orElse(null);

        if (targetMembership == null) {
            return;
        }

        User target = targetMembership.getUser();

        if (target == null || target.getEmail() == null) {
            return;
        }

        if ("OFFER".equals(request.getType())
                && request.getSdp() == null) {
            return;
        }

        if ("ANSWER".equals(request.getType())
                && request.getSdp() == null) {
            return;
        }

        if ("ICE_CANDIDATE".equals(request.getType())
                && request.getCandidate() == null) {
            return;
        }

        CallSignalRequest response = new CallSignalRequest();

        response.setConversationId(request.getConversationId());
        response.setTargetUserId(sender.getId());
        response.setType(request.getType());
        response.setCallType(request.getCallType());
        response.setCameraEnabled(request.getCameraEnabled());
        response.setScreenSharing(request.getScreenSharing());
        response.setSdp(request.getSdp());
        response.setCandidate(request.getCandidate());
        response.setSdpMid(request.getSdpMid());
        response.setSdpMLineIndex(request.getSdpMLineIndex());
        response.setSenderUsername(sender.getUsername());
        response.setSenderProfileImage(sender.getProfileImage());
        response.setSenderUserId(sender.getId());

        messagingTemplate.convertAndSendToUser(
                target.getEmail(),
                "/queue/calls",
                response
        );
    }
}


package com.connectnow.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.connectnow.entity.GroupInvitation;

public interface GroupInvitationRepository
        extends JpaRepository<GroupInvitation, Long> {

    Optional<GroupInvitation> findByToken(String token);

    List<GroupInvitation> findByConversationIdAndActiveTrue(
            Long conversationId
    );

    boolean existsByToken(String token);
}

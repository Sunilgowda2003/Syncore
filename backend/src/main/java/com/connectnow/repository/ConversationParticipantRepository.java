package com.connectnow.repository;

import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.connectnow.entity.ConversationParticipant;

@Repository
public interface ConversationParticipantRepository
        extends JpaRepository<ConversationParticipant, Long> {

    List<ConversationParticipant> findByUserId(Long userId);

    List<ConversationParticipant> findByConversationId(Long conversationId);

    Optional<ConversationParticipant> findByConversationIdAndUserId(
            Long conversationId,
            Long userId
    );

    boolean existsByConversationIdAndUserId(
            Long conversationId,
            Long userId
    );

    @Query("""
            SELECT COUNT(cp) > 0
            FROM ConversationParticipant cp
            JOIN cp.conversation c
            JOIN c.participants other
            WHERE c.type = com.connectnow.entity.ConversationType.DIRECT
              AND cp.user.id = :userId
              AND other.user.id = :otherUserId
        """)
        boolean existsDirectConversationBetweenUsers(
                @Param("userId") Long userId,
                @Param("otherUserId") Long otherUserId
        );
}
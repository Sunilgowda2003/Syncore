
package com.connectnow.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.connectnow.entity.MessageReaction;

@Repository
public interface MessageReactionRepository
        extends JpaRepository<MessageReaction, Long> {

    List<MessageReaction> findByMessageId(Long messageId);

    List<MessageReaction> findByUserId(Long userId);

    Optional<MessageReaction> findByMessageIdAndUserIdAndEmoji(
            Long messageId,
            Long userId,
            String emoji
    );

    boolean existsByMessageIdAndUserIdAndEmoji(
            Long messageId,
            Long userId,
            String emoji
    );

    void deleteByMessageIdAndUserIdAndEmoji(
            Long messageId,
            Long userId,
            String emoji
    );

    void deleteByMessageIdAndUserId(
            Long messageId,
            Long userId
    );
}

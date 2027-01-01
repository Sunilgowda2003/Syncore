
package com.connectnow.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.connectnow.entity.StarredMessage;

public interface StarredMessageRepository
        extends JpaRepository<StarredMessage, Long> {

    Optional<StarredMessage> findByUserIdAndMessageId(
            Long userId,
            Long messageId
    );

    List<StarredMessage> findByUserIdOrderByStarredAtDesc(
            Long userId
    );

    boolean existsByUserIdAndMessageId(
            Long userId,
            Long messageId
    );
}

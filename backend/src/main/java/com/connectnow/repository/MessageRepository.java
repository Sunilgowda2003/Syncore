package com.connectnow.repository;

import java.util.List;
import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.connectnow.entity.Message;

@Repository
public interface MessageRepository extends JpaRepository<Message, Long> {

    List<Message> findByConversationIdOrderByCreatedAtAsc(Long conversationId);

    List<Message> findByConversationIdOrderByCreatedAtDesc(
            Long conversationId,
            Pageable pageable
    );

    Optional<Message> findByIdAndConversationId(
            Long messageId,
            Long conversationId
    );

    List<Message> findBySenderIdOrderByCreatedAtDesc(Long senderId);

    List<Message> findByConversationIdAndContentContainingIgnoreCaseOrderByCreatedAtDesc(
            Long conversationId,
            String content
    );

    List<Message> findByConversationIdAndContentContainingIgnoreCaseAndDeletedFalseOrderByCreatedAtDesc(
            Long conversationId,
            String content
    );

    List<Message> findByConversationIdAndCreatedAtAfterOrderByCreatedAtAsc(
            Long conversationId,
            LocalDateTime clearedAt
    );

    List<Message> findByConversationIdAndContentContainingIgnoreCaseAndDeletedFalseAndCreatedAtAfterOrderByCreatedAtDesc(
            Long conversationId,
            String content,
            LocalDateTime clearedAt
    );
}
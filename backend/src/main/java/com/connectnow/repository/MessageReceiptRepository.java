
package com.connectnow.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.connectnow.entity.MessageReceipt;

@Repository
public interface MessageReceiptRepository
        extends JpaRepository<MessageReceipt, Long> {

    List<MessageReceipt> findByMessageId(Long messageId);

    List<MessageReceipt> findByUserId(Long userId);

    Optional<MessageReceipt> findByMessageIdAndUserId(
            Long messageId,
            Long userId
    );

    boolean existsByMessageIdAndUserId(
            Long messageId,
            Long userId
    );

    @Query("""
            SELECT r
            FROM MessageReceipt r
            WHERE r.message.conversation.id = :conversationId
        """)
        List<MessageReceipt> findAllByConversationId(
                @Param("conversationId") Long conversationId
        );

    @Query("""
            SELECT COUNT(r)
            FROM MessageReceipt r
            WHERE r.message.conversation.id = :conversationId
              AND r.user.id = :userId
              AND r.readAt IS NULL
              AND r.message.sender.id <> :userId
              AND r.message.deleted = false
        """)
        long countUnreadMessages(
                @Param("conversationId") Long conversationId,
                @Param("userId") Long userId
        );
}

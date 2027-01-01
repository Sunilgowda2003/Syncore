
package com.connectnow.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.connectnow.entity.MessageAttachment;

public interface MessageAttachmentRepository
        extends JpaRepository<MessageAttachment, Long> {

    List<MessageAttachment> findByMessageId(Long messageId);

    Optional<MessageAttachment> findByStoredFilename(
            String storedFilename
    );
}

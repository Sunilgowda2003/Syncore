
package com.connectnow.dto;

import com.connectnow.entity.MessageAttachment;

public class AttachmentResponse {

    private Long id;
    private String originalFilename;
    private String contentType;
    private long size;
    private String downloadUrl;

    public AttachmentResponse(MessageAttachment attachment) {
        this.id = attachment.getId();
        this.originalFilename = attachment.getOriginalFilename();
        this.contentType = attachment.getContentType();
        this.size = attachment.getSize();
        this.downloadUrl = "/api/messages/attachments/"
                + attachment.getId()
                + "/download";
    }

    public Long getId() {
        return id;
    }

    public String getOriginalFilename() {
        return originalFilename;
    }

    public String getContentType() {
        return contentType;
    }

    public long getSize() {
        return size;
    }

    public String getDownloadUrl() {
        return downloadUrl;
    }
}

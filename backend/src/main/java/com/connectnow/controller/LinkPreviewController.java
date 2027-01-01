
package com.connectnow.controller;

import com.connectnow.dto.LinkPreviewResponse;
import com.connectnow.service.LinkPreviewService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/link-previews")
public class LinkPreviewController {

    private final LinkPreviewService linkPreviewService;

    public LinkPreviewController(
            LinkPreviewService linkPreviewService) {
        this.linkPreviewService = linkPreviewService;
    }

    @GetMapping
    public ResponseEntity<LinkPreviewResponse> getLinkPreview(
            @RequestParam String url,
            Authentication authentication) {

        LinkPreviewResponse preview =
                linkPreviewService.getPreview(url);

        return ResponseEntity.ok(preview);
    }
}

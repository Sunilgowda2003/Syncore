
package com.connectnow.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.connectnow.dto.NotificationResponse;
import com.connectnow.entity.User;
import com.connectnow.service.NotificationService;
import com.connectnow.service.UserService;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final UserService userService;

    public NotificationController(
            NotificationService notificationService,
            UserService userService) {
        this.notificationService = notificationService;
        this.userService = userService;
    }

    private Long getCurrentUserId(Principal principal) {
        if (principal == null) {
            throw new IllegalStateException("Authentication required");
        }

        User user = userService.getUserByEmail(principal.getName());
        return user.getId();
    }

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications(
            Principal principal) {

        Long userId = getCurrentUserId(principal);

        return ResponseEntity.ok(
                notificationService.getNotifications(userId));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Long> getUnreadCount(
            Principal principal) {

        Long userId = getCurrentUserId(principal);

        return ResponseEntity.ok(
                notificationService.getUnreadCount(userId));
    }

    @PutMapping("/{notificationId}/read")
    public ResponseEntity<Void> markAsRead(
            @PathVariable Long notificationId,
            Principal principal) {

        Long userId = getCurrentUserId(principal);

        notificationService.markAsRead(notificationId, userId);

        return ResponseEntity.noContent().build();
    }

    @PutMapping("/read-all")
    public ResponseEntity<Void> markAllAsRead(
            Principal principal) {

        Long userId = getCurrentUserId(principal);

        notificationService.markAllAsRead(userId);

        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{notificationId}")
    public ResponseEntity<Void> deleteNotification(
            @PathVariable Long notificationId,
            Principal principal) {

        Long userId = getCurrentUserId(principal);

        notificationService.deleteNotification(notificationId, userId);

        return ResponseEntity.noContent().build();
    }


}

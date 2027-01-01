
package com.connectnow.controller;

import java.util.List;
import com.connectnow.dto.PrivacySettingsRequest;
import com.connectnow.dto.PrivacySettingsResponse;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import com.connectnow.dto.UpdateProfileRequest;
import com.connectnow.service.PresenceService;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;

import com.connectnow.service.FileStorageService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.connectnow.dto.UserProfileResponse;
import com.connectnow.entity.User;
import com.connectnow.service.UserService;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final FileStorageService fileStorageService;
    private final PresenceService presenceService;

    public UserController(
            UserService userService,
            FileStorageService fileStorageService,
            PresenceService presenceService) {

        this.userService = userService;
        this.fileStorageService = fileStorageService;
        this.presenceService = presenceService;
    }

    // Get currently authenticated user's profile
    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getMyProfile(
            Authentication authentication) {

        String email = authentication.getName();

        User user = userService.getUserByEmail(email);

        return ResponseEntity.ok(new UserProfileResponse(user));
    }


    // Get all users except the currently authenticated user
    @GetMapping
    public ResponseEntity<List<UserProfileResponse>> getAllUsers(
            Authentication authentication) {

        String currentUserEmail = authentication.getName();

        List<UserProfileResponse> users = userService
                .getAllUsersExcept(currentUserEmail)
                .stream()
                .map(UserProfileResponse::new)
                .toList();

        return ResponseEntity.ok(users);
    }

 // Update currently authenticated user's profile
    @PutMapping("/me")
    public ResponseEntity<?> updateMyProfile(
            Authentication authentication,
            @RequestBody UpdateProfileRequest request) {

        try {
            String email = authentication.getName();

            User updatedUser = userService.updateProfile(
                    email,
                    request
            );

            return ResponseEntity.ok(
                    new UserProfileResponse(updatedUser)
            );

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }


@PostMapping(
        value = "/me/profile-image",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
)
public ResponseEntity<UserProfileResponse> uploadProfileImage(
        @RequestParam("file") MultipartFile file,
        Authentication authentication) {
    System.out.println("PROFILE IMAGE CONTROLLER REACHED");
    System.out.println("AUTHENTICATED USER: " + authentication.getName());
    System.out.println("PROFILE FILE NAME: " + file.getOriginalFilename());
    System.out.println("PROFILE FILE TYPE: " + file.getContentType());
    System.out.println("PROFILE FILE SIZE: " + file.getSize());

    FileStorageService.StoredFile storedFile =
            fileStorageService.storeProfileImage(file);

    System.out.println("PROFILE IMAGE STORED: " +
            storedFile.storedFilename());


    User updatedUser = userService.updateProfileImage(
            authentication.getName(),
            storedFile.storedFilename()
    );

    return ResponseEntity
            .status(HttpStatus.OK)
            .body(new UserProfileResponse(updatedUser));
}


@GetMapping("/{userId}/profile-image")
public ResponseEntity<Resource> getProfileImage(
        @PathVariable Long userId,
        Authentication authentication) {

    if (!userService.canViewProfile(
            authentication.getName(),
            userId)) {

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You are not allowed to view this profile picture"
        );
    }

    // Only authenticated users can access profile pictures.
    User user = userService.getUserById(userId);

    String filename = user.getProfileImage();

    if (filename == null || filename.isBlank()) {
        throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Profile picture not found"
        );
    }

    try {
        Path filePath = fileStorageService.getFilePath(filename);

        if (!Files.exists(filePath) || !Files.isRegularFile(filePath)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Profile picture file not found"
            );
        }

        Resource resource = new UrlResource(filePath.toUri());

        String contentType = Files.probeContentType(filePath);

        MediaType mediaType = contentType != null
                ? MediaType.parseMediaType(contentType)
                : MediaType.APPLICATION_OCTET_STREAM;

        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "inline"
                )
                .body(resource);

    } catch (IOException exception) {
        throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to load profile picture"
        );
    }
}

@DeleteMapping("/me/profile-image")
public ResponseEntity<UserProfileResponse> removeProfileImage(
        Authentication authentication) {

    User user = userService.getUserByEmail(authentication.getName());

    String oldFilename = user.getProfileImage();

    User updatedUser = userService.removeProfileImage(
            authentication.getName()
    );

    fileStorageService.deleteProfileImage(oldFilename);

    return ResponseEntity.ok(new UserProfileResponse(updatedUser));
}


@PutMapping("/me/privacy")
public ResponseEntity<?> updateMyPrivacySettings(
        Authentication authentication,
        @RequestBody PrivacySettingsRequest request) {

    try {
        User updatedUser = userService.updatePrivacySettings(
                authentication.getName(),
                request.getProfileVisibility(),
                request.isShowOnlineStatus(),
                request.isShowLastSeen(),
                request.isReadReceipts()
        );
        presenceService.broadcastCurrentPresence(updatedUser);

        return ResponseEntity.ok(
                new PrivacySettingsResponse(updatedUser)
        );

    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(e.getMessage());
    }
}

@GetMapping("/me/privacy")
public ResponseEntity<PrivacySettingsResponse> getMyPrivacySettings(
        Authentication authentication) {

    User user = userService.getUserByEmail(authentication.getName());

    return ResponseEntity.ok(
            new PrivacySettingsResponse(user)
    );
}


}

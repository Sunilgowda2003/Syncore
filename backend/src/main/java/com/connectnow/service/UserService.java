
package com.connectnow.service;

import java.util.List;
import com.connectnow.repository.ConversationParticipantRepository;
import com.connectnow.dto.UpdateProfileRequest;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.connectnow.entity.User;
import com.connectnow.repository.UserRepository;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final ConversationParticipantRepository conversationParticipantRepository;

    public UserService(
            UserRepository userRepository,
            ConversationParticipantRepository conversationParticipantRepository) {
        this.userRepository = userRepository;
        this.conversationParticipantRepository = conversationParticipantRepository;
    }

    // Save user
    public User saveUser(User user) {
        return userRepository.save(user);
    }

    // Find user by email
    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }

    // Find user by username
    @Transactional(readOnly = true)
    public Optional<User> findByUsername(String username) {
        return userRepository.findByUsername(username);
    }

    // Get all users
    @Transactional(readOnly = true)
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    // Check email availability
    @Transactional(readOnly = true)
    public boolean emailExists(String email) {
        return userRepository.existsByEmail(email);
    }

    // Check username availability
    @Transactional(readOnly = true)
    public boolean usernameExists(String username) {
        return userRepository.existsByUsername(username);
    }

    // Get user by email or throw exception
    @Transactional(readOnly = true)
    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() ->
                    new RuntimeException("User not found"));
    }



    @Transactional(readOnly = true)
    public User getUserById(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() ->
                        new RuntimeException("User not found"));
    }

    @Transactional(readOnly = true)
    public boolean canViewProfile(String viewerEmail, Long targetUserId) {

        User viewer = getUserByEmail(viewerEmail);
        User target = getUserById(targetUserId);

        // Users can always view their own profile.
        if (viewer.getId().equals(target.getId())) {
            return true;
        }

        String visibility = target.getProfileVisibility();

        if ("everyone".equals(visibility)) {
            return true;
        }

        if ("contacts".equals(visibility)) {
            return conversationParticipantRepository
                    .existsDirectConversationBetweenUsers(
                            viewer.getId(),
                            target.getId()
                    );
        }

        return false;
    }

 // Update authenticated user's profile
    public User updateProfile(
            String email,
            UpdateProfileRequest request) {

        User user = getUserByEmail(email);

        // Validate username
        if (request.getUsername() == null ||
                request.getUsername().isBlank()) {
            throw new IllegalArgumentException(
                    "Username cannot be empty");
        }

        String username = request.getUsername().trim();

        if (username.length() > 50) {
            throw new IllegalArgumentException(
                    "Username cannot exceed 50 characters");
        }

        // Check whether another user already uses this username
        Optional<User> existingUser =
                userRepository.findByUsername(username);

        if (existingUser.isPresent() &&
                !existingUser.get().getId().equals(user.getId())) {
            throw new IllegalArgumentException(
                    "Username is already taken");
        }

        user.setUsername(username);

        // Update profile image only when provided
        if (request.getProfileImage() != null) {
            String profileImage = request.getProfileImage().trim();

            if (profileImage.length() > 500) {
                throw new IllegalArgumentException(
                        "Profile image URL cannot exceed 500 characters");
            }

            user.setProfileImage(
                    profileImage.isEmpty() ? null : profileImage);
        }

        return userRepository.save(user);
    }


public User updateProfileImage(String email, String imageFilename) {

    User user = getUserByEmail(email);

    user.setProfileImage(imageFilename);

    return userRepository.save(user);
}


    // Get all users except current user
@Transactional(readOnly = true)
public List<User> getAllUsersExcept(String email) {

    User currentUser = getUserByEmail(email);

    return userRepository.findAll()
            .stream()
            .filter(user ->
                    !user.getId().equals(currentUser.getId()))
            .filter(user -> {

                String visibility = user.getProfileVisibility();

                if ("everyone".equals(visibility)) {
                    return true;
                }

                if ("contacts".equals(visibility)) {
                    return conversationParticipantRepository
                            .existsDirectConversationBetweenUsers(
                                    currentUser.getId(),
                                    user.getId()
                            );
                }

                return false;
            })
            .toList();
}

    public User removeProfileImage(String email) {
        User user = getUserByEmail(email);

        user.setProfileImage(null);

        return userRepository.save(user);
    }


public User updatePrivacySettings(
        String email,
        String profileVisibility,
        boolean showOnlineStatus,
        boolean showLastSeen,
        boolean readReceipts) {

    User user = getUserByEmail(email);

    if (profileVisibility == null ||
            !List.of("everyone", "contacts", "nobody")
                    .contains(profileVisibility.toLowerCase())) {
        throw new IllegalArgumentException(
                "Invalid profile visibility setting");
    }

    user.setProfileVisibility(
            profileVisibility.toLowerCase());

    user.setShowOnlineStatus(showOnlineStatus);
    user.setShowLastSeen(showLastSeen);
    user.setReadReceipts(readReceipts);

    return userRepository.save(user);
}

}

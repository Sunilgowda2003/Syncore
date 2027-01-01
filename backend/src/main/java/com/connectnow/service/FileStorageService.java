
package com.connectnow.service;

import java.io.IOException;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FileStorageService {

    private static final long MAX_FILE_SIZE = 100 * 1024 * 1024;

    private static final Map<String, String> ALLOWED_TYPES = Map.ofEntries(
        Map.entry("image/jpeg", ".jpg"),
        Map.entry("image/png", ".png"),
        Map.entry("image/gif", ".gif"),
        Map.entry("image/webp", ".webp"),
        Map.entry("application/pdf", ".pdf"),
        Map.entry("text/plain", ".txt"),
        Map.entry("application/msword", ".doc"),
        Map.entry(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".docx"
        ),
        Map.entry("application/vnd.ms-excel", ".xls"),
        Map.entry(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ".xlsx"
        ),

        Map.entry("video/mp4", ".mp4"),
        Map.entry("video/webm", ".webm"),
        Map.entry("video/quicktime", ".mov"),
        Map.entry("audio/webm", ".webm"),
        Map.entry("audio/ogg", ".ogg"),
        Map.entry("audio/mp4", ".m4a")
    );

    private final Path uploadDirectory;

    public FileStorageService(
            @Value("${app.file.upload-dir}") String uploadDirectory) {

        this.uploadDirectory = Paths.get(uploadDirectory)
                .toAbsolutePath()
                .normalize();

        System.out.println("========== FILE STORAGE CONFIG ==========");
        System.out.println("Configured upload directory: " + uploadDirectory);
        System.out.println("Resolved upload directory: " + this.uploadDirectory);
        System.out.println("==========================================");
    }


    public StoredFile storeFile(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Please select a file"
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "File size must not exceed 15 MB"
            );
        }

        String contentType = file.getContentType();

        System.out.println("UPLOAD FILE NAME: " + file.getOriginalFilename());
        System.out.println("UPLOAD CONTENT TYPE: " + contentType);
        System.out.println("UPLOAD FILE SIZE: " + file.getSize());

        // Remove MIME type parameters such as ;codecs=opus
        String normalizedContentType = contentType == null
                ? ""
                : contentType.split(";")[0].trim().toLowerCase();

        String extension = ALLOWED_TYPES.get(normalizedContentType);

        if (extension == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "File type is not supported"
            );
        }

        String storedFilename = UUID.randomUUID() + extension;

        try {
            Files.createDirectories(uploadDirectory);

            Path destination = uploadDirectory
                    .resolve(storedFilename)
                    .normalize();

            if (!destination.startsWith(uploadDirectory)) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid file path"
                );
            }

            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(
                    inputStream,
                    destination,
                    StandardCopyOption.REPLACE_EXISTING
                );
            }

            return new StoredFile(
                storedFilename,
                file.getOriginalFilename(),
                contentType,
                file.getSize()
            );

        } catch (IOException exception) {
            exception.printStackTrace();
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to store uploaded file"
            );
        }
    }


public StoredFile storeProfileImage(MultipartFile file) {

    if (file == null || file.isEmpty()) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Please select a profile picture"
        );
    }

    if (file.getSize() > 5 * 1024 * 1024) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Profile picture must not exceed 5 MB"
        );
    }

    String contentType = file.getContentType();

    if (contentType == null) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid image type"
        );
    }

 // Validate actual image content, not just the declared MIME type
    try (InputStream inputStream = file.getInputStream()) {

        BufferedImage image = ImageIO.read(inputStream);
        System.out.println("IMAGE CONTENT VALIDATION REACHED");
        System.out.println("IMAGE DECODE RESULT: " + (image != null));

        if (image == null) {
            System.out.println("REJECTING INVALID IMAGE WITH HTTP 400");
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file is not a valid image"
            );
        }

    } catch (IOException exception) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Unable to read uploaded image"
        );
    }

    String normalizedType = contentType
            .split(";")[0]
            .trim()
            .toLowerCase();

    String extension;

    switch (normalizedType) {
        case "image/jpeg":
            extension = ".jpg";
            break;
        case "image/png":
            extension = ".png";
            break;
        case "image/webp":
            extension = ".webp";
            break;
        default:
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only JPG, PNG, and WebP images are allowed"
            );
    }

    try {
        Files.createDirectories(uploadDirectory);

        String storedFilename = UUID.randomUUID() + extension;

        Path destination = uploadDirectory
                .resolve(storedFilename)
                .normalize();

        if (!destination.startsWith(uploadDirectory)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid file path"
            );
        }

        Files.write(destination, file.getBytes());

        return new StoredFile(
                storedFilename,
                file.getOriginalFilename(),
                normalizedType,
                file.getSize()
        );

    } catch (IOException exception) {
        throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Unable to store profile picture"
        );
    }
}


    public Path getFilePath(String storedFilename) {

        Path filePath = uploadDirectory
                .resolve(storedFilename)
                .normalize();

        if (!filePath.startsWith(uploadDirectory)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid file path"
            );
        }

        return filePath;
    }

    public void deleteProfileImage(String storedFilename) {
        if (storedFilename == null || storedFilename.isBlank()) {
            return;
        }

        Path filePath = getFilePath(storedFilename);

        try {
            Files.deleteIfExists(filePath);
        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Unable to delete profile picture"
            );
        }
    }

    public record StoredFile(
        String storedFilename,
        String originalFilename,
        String contentType,
        long size
    ) {}
}

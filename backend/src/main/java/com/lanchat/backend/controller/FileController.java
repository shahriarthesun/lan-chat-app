package com.lanchat.backend.controller;

import com.lanchat.backend.model.ChatMessage;
import com.lanchat.backend.service.ChatMessageService;
import com.lanchat.backend.service.FileStorageService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class FileController {

    private final FileStorageService fileStorageService;
    private final ChatMessageService chatMessageService;
    private final SimpMessagingTemplate messagingTemplate;

    // Upload file
    @PostMapping("/upload")
    public ResponseEntity<?> uploadFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam("sender") String sender,
            @RequestParam("receiver") String receiver) {

        try {
            if (file.isEmpty()) {
                return ResponseEntity.badRequest().body("File is empty");
            }

            // Check file size (max 10MB)
            if (file.getSize() > 10 * 1024 * 1024) {
                return ResponseEntity.badRequest().body("File size exceeds 10MB limit");
            }

            // Store file - this now returns complete URL
            String fileUrl = fileStorageService.storeFile(file, sender);
            String fileName = file.getOriginalFilename();
            String fileType = file.getContentType();
            long fileSize = file.getSize();

            // Create chat message with file
            ChatMessage chatMessage = new ChatMessage();
            chatMessage.setSender(sender);
            chatMessage.setReceiver(receiver);
            chatMessage.setMessage("📎 " + fileName);
            chatMessage.setFileName(fileName);
            chatMessage.setFileUrl(fileUrl);
            chatMessage.setFileType(fileType);
            chatMessage.setFileSize(fileSize);
            chatMessage.setHasAttachment(true);

            // Save to database
            ChatMessage savedMessage = chatMessageService.sendMessage(chatMessage);

            // Deliver the file message in real time, exactly like text messages sent over STOMP
            messagingTemplate.convertAndSend("/topic/messages", savedMessage);

            // Prepare response
            Map<String, Object> response = new HashMap<>();
            response.put("message", "File uploaded successfully");
            response.put("fileUrl", fileUrl);
            response.put("fileName", fileName);
            response.put("fileSize", fileSize);
            response.put("fileType", fileType);
            response.put("chatMessage", savedMessage);

            return ResponseEntity.ok(response);

        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Failed to upload file: " + e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Error: " + e.getMessage());
        }
    }

    // Download file
    @GetMapping("/download/{filename:.+}")
    public ResponseEntity<Resource> downloadFile(@PathVariable String filename) {
        try {
            Path filePath = fileStorageService.loadFile(filename);
            Resource resource = new UrlResource(filePath.toUri());

            if (!resource.exists() || !resource.isReadable()) {
                return ResponseEntity.notFound().build();
            }

            String contentType = fileStorageService.getContentType(filename);

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            "inline; filename=\"" + filename + "\"")
                    .body(resource);

        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }


    // Get files between users
    @GetMapping("/user-files")
    public ResponseEntity<?> getUserFiles(
            @RequestParam String sender,
            @RequestParam String receiver) {

        return ResponseEntity.ok(chatMessageService.getChatHistory(sender, receiver)
                .stream()
                .filter(ChatMessage::getHasAttachment)
                .toList());
    }

    @GetMapping("/test-url")
    public ResponseEntity<String> testUrl(HttpServletRequest request) {
        String baseUrl = "http://" + request.getServerName() + ":" + request.getServerPort();
        String fixedUrl = "http://localhost:" + request.getServerPort();

        return ResponseEntity.ok("Server URL test:\n" +
                "Server name from request: " + request.getServerName() + "\n" +
                "Base URL: " + baseUrl + "\n" +
                "Fixed URL (use this): " + fixedUrl + "\n" +
                "Use this in application.yml: " + fixedUrl);
    }
}
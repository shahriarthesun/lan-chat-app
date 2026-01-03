package com.lanchat.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "file_messages")
@Data
public class FileMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String sender;
    private String receiver;
    private String fileName;
    private String fileUrl;
    private String fileType;
    private Long fileSize; // in bytes
    private LocalDateTime timestamp = LocalDateTime.now();
    private String messageId; // Optional: associate with a chat message

    // Constructor
    public FileMessage() {}

    public FileMessage(String sender, String receiver, String fileName,
                       String fileUrl, String fileType, Long fileSize) {
        this.sender = sender;
        this.receiver = receiver;
        this.fileName = fileName;
        this.fileUrl = fileUrl;
        this.fileType = fileType;
        this.fileSize = fileSize;
    }
}
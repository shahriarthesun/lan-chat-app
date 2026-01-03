package com.lanchat.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Data
@Table(name = "chat_messages")
public class ChatMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String sender;
    private String receiver;
    private String message;

    // File attachment fields
    private String fileName;
    private String fileUrl;
    private String fileType;
    private Long fileSize; // in bytes
    private Boolean hasAttachment = false;

    private LocalDateTime timestamp = LocalDateTime.now();

    // Typing event class remains the same
    public static class TypingEvent {
        private String sender;
        private String receiver;
        private boolean typing;

        public TypingEvent() {}
        public TypingEvent(String sender, String receiver, boolean typing) {
            this.sender = sender;
            this.receiver = receiver;
            this.typing = typing;
        }

        // Getters and setters
        public String getSender() { return sender; }
        public void setSender(String sender) { this.sender = sender; }
        public String getReceiver() { return receiver; }
        public void setReceiver(String receiver) { this.receiver = receiver; }
        public boolean isTyping() { return typing; }
        public void setTyping(boolean typing) { this.typing = typing; }
    }
}
package com.lanchat.backend.controller;

import com.lanchat.backend.model.ChatMessage;
import com.lanchat.backend.repository.ChatMessageRepository;
import com.lanchat.backend.service.ChatMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
public class MessageDeleteController {

    private final ChatMessageService chatMessageService;
    private final ChatMessageRepository chatMessageRepository;

    @DeleteMapping("/{messageId}")
    public ResponseEntity<?> deleteMessage(
            @PathVariable Long messageId,
            @RequestParam String username) {

        try {
            ChatMessage message = chatMessageRepository.findById(messageId)
                    .orElseThrow(() -> new RuntimeException("Message not found"));

            // Check if user is the sender
            if (!message.getSender().equals(username)) {
                return ResponseEntity.status(403).body("You can only delete your own messages");
            }

            // Delete the message
            chatMessageRepository.deleteById(messageId);

            return ResponseEntity.ok().body("{\"message\": \"Message deleted successfully\"}");

        } catch (Exception e) {
            return ResponseEntity.badRequest().body("{\"error\": \"" + e.getMessage() + "\"}");
        }
    }

    @MessageMapping("/deleteMessage")
    @SendTo("/topic/messages.deleted")
    public Long broadcastDeletedMessage(Long messageId) {
        return messageId;
    }
}
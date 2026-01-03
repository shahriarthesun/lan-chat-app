package com.lanchat.backend.controller;

import com.lanchat.backend.model.ChatMessage;
import com.lanchat.backend.service.ChatMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

@Controller
@RequiredArgsConstructor
public class ChatWebSocketController {

    private final ChatMessageService chatMessageService;

    @MessageMapping("/sendMessage")
    @SendTo("/topic/messages")
    public ChatMessage sendMessage(ChatMessage message) {
        // Persist message in DB
        ChatMessage savedMessage = chatMessageService.sendMessage(message);
        return savedMessage; // broadcast to all subscribers
    }

    @MessageMapping("/typing")
    @SendTo("/topic/typing")
    public ChatMessage.TypingEvent handleTyping(ChatMessage.TypingEvent typingEvent) {
        System.out.println("Typing event: " + typingEvent.getSender() + " -> " +
                typingEvent.getReceiver() + " typing: " + typingEvent.isTyping());
        return typingEvent;
    }

    // New: Handle file sharing notifications
    @MessageMapping("/fileShared")
    @SendTo("/topic/files")
    public ChatMessage handleFileShare(ChatMessage message) {
        System.out.println("File shared: " + message.getFileName() +
                " from " + message.getSender() + " to " + message.getReceiver());
        return chatMessageService.sendMessage(message);
    }
}
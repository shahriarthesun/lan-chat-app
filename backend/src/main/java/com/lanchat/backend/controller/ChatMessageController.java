package com.lanchat.backend.controller;

import com.lanchat.backend.model.ChatMessage;
import com.lanchat.backend.service.ChatMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
public class ChatMessageController {

    private final ChatMessageService chatMessageService;

    // Send a message
    @PostMapping("/send")
    public ChatMessage sendMessage(@RequestBody ChatMessage message) {
        return chatMessageService.sendMessage(message);
    }

    // Get chat history between two users
    @GetMapping("/history")
    public List<ChatMessage> getHistory(
            @RequestParam String sender,
            @RequestParam String receiver
    ) {
        return chatMessageService.getChatHistory(sender, receiver);
    }

}

package com.lanchat.backend.service;

import com.lanchat.backend.model.ChatMessage;
import com.lanchat.backend.repository.ChatMessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ChatMessageService {

    private final ChatMessageRepository chatMessageRepository;

    public ChatMessage sendMessage(ChatMessage msg) {
        msg.setTimestamp(LocalDateTime.now());
        if (msg.getHasAttachment() == null) {
            msg.setHasAttachment(false);
        }
        return chatMessageRepository.save(msg);
    }

    public List<ChatMessage> getChatHistory(String user1, String user2) {
        return chatMessageRepository.getChatHistory(user1, user2);
    }

    public List<ChatMessage> getFilesBetweenUsers(String user1, String user2) {
        return chatMessageRepository.getChatHistory(user1, user2)
                .stream()
                .filter(ChatMessage::getHasAttachment)
                .toList();
    }
}
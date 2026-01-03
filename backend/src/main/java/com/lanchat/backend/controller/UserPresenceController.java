package com.lanchat.backend.controller;

import com.lanchat.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.List;
import java.util.Map;

@Controller
@RequiredArgsConstructor
public class UserPresenceController {

    private final UserService userService;

    @MessageMapping("/user.online")
    @SendTo("/topic/users.online")
    public List<String> userOnline(SimpMessageHeaderAccessor headerAccessor) {
        String username = getUsernameFromHeader(headerAccessor);
        if (username != null) {
            userService.userConnected(username, headerAccessor.getSessionId());
            return userService.getAllUsers();
        }
        return List.of();
    }

    @MessageMapping("/user.offline")
    @SendTo("/topic/users.offline")
    public String userOffline(SimpMessageHeaderAccessor headerAccessor) {
        String username = getUsernameFromHeader(headerAccessor);
        if (username != null) {
            userService.userDisconnected(username);
            return username;
        }
        return "";
    }

    @EventListener
    public void handleWebSocketConnect(SessionConnectEvent event) {
        // Optional: Handle connection
    }

    @EventListener
    public void handleWebSocketDisconnect(SessionDisconnectEvent event) {
        // Optional: Handle disconnection
    }

    private String getUsernameFromHeader(SimpMessageHeaderAccessor headerAccessor) {
        Map<String, List<String>> nativeHeaders = (Map<String, List<String>>) headerAccessor.getHeader("nativeHeaders");
        if (nativeHeaders != null && nativeHeaders.containsKey("username")) {
            List<String> usernames = nativeHeaders.get("username");
            if (!usernames.isEmpty()) {
                return usernames.get(0);
            }
        }
        return null;
    }
}
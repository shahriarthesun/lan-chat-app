package com.lanchat.backend.controller;

import com.lanchat.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/all")
    public ResponseEntity<Map<String, Boolean>> getAllUsersWithStatus() {
        Map<String, Boolean> usersWithStatus = new LinkedHashMap<>();

        // Add test users (you can fetch from Keycloak or database)
        usersWithStatus.put("testuser", userService.isUserOnline("testuser"));
        usersWithStatus.put("testuser2", userService.isUserOnline("testuser2"));

        // Add all online users
        userService.getOnlineUsers().forEach(user ->
                usersWithStatus.put(user, true));

        return ResponseEntity.ok(usersWithStatus);
    }

    @GetMapping("/online")
    public ResponseEntity<Map<String, String>> getOnlineUsers() {
        Map<String, String> onlineUsers = new LinkedHashMap<>();
        userService.getOnlineUsers().forEach(user ->
                onlineUsers.put(user, "online"));
        return ResponseEntity.ok(onlineUsers);
    }
}
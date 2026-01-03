package com.lanchat.backend.service;

import org.springframework.stereotype.Service;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class UserService {
    private final ConcurrentHashMap<String, String> onlineUsers = new ConcurrentHashMap<>(); // username -> sessionId
    private final List<String> allRegisteredUsers = new ArrayList<>(); // Store all registered users

    public void addRegisteredUser(String username) {
        if (!allRegisteredUsers.contains(username)) {
            allRegisteredUsers.add(username);
        }
    }

    public void userConnected(String username, String sessionId) {
        onlineUsers.put(username, sessionId);
        addRegisteredUser(username);
    }

    public void userDisconnected(String username) {
        onlineUsers.remove(username);
    }

    public void userDisconnectedBySessionId(String sessionId) {
        onlineUsers.entrySet().removeIf(entry -> entry.getValue().equals(sessionId));
    }

    public List<String> getAllUsers() {
        // Return all registered users with their online status
        List<String> users = new ArrayList<>(allRegisteredUsers);
        users.sort((u1, u2) -> {
            boolean u1Online = onlineUsers.containsKey(u1);
            boolean u2Online = onlineUsers.containsKey(u2);
            return Boolean.compare(u2Online, u1Online); // Online users first
        });
        return users;
    }

    public List<String> getOnlineUsers() {
        return new ArrayList<>(onlineUsers.keySet());
    }

    public Map<String, Boolean> getAllUsersWithStatus() {
        Map<String, Boolean> usersWithStatus = new LinkedHashMap<>();
        List<String> allUsers = getAllUsers();
        for (String user : allUsers) {
            usersWithStatus.put(user, onlineUsers.containsKey(user));
        }
        return usersWithStatus;
    }

    public boolean isUserOnline(String username) {
        return onlineUsers.containsKey(username);
    }
}
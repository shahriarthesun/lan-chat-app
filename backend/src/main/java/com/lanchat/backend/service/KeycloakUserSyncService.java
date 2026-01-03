package com.lanchat.backend.service;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class KeycloakUserSyncService {

    private final UserService userService;

    @PostConstruct
    public void init() {
        // Add initial users (you can fetch from Keycloak API here)
        // For now, we'll add some test users
        userService.addRegisteredUser("testuser");
        userService.addRegisteredUser("testuser2");
    }
}
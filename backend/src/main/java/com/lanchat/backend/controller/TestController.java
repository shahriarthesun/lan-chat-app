package com.lanchat.backend.controller;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class TestController {

    @GetMapping("/test")
    public String test() {
        return "{\"message\": \"Backend is working!\"}";
    }

    @GetMapping("/messages/simple")
    public String simpleMessage() {
        return "[{\"id\": 1, \"sender\": \"test\", \"receiver\": \"test2\", \"message\": \"Hello from backend!\", \"timestamp\": \"2025-12-08T12:00:00\"}]";
    }
}
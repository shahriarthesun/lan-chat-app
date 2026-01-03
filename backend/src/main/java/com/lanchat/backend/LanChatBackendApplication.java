package com.lanchat.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.CommandLineRunner;
import org.springframework.beans.factory.annotation.Autowired;
import com.lanchat.backend.model.User;
import com.lanchat.backend.repository.UserRepository;

@SpringBootApplication
public class LanChatBackendApplication implements CommandLineRunner {

    @Autowired
    private UserRepository userRepository;

    public static void main(String[] args) {
        SpringApplication.run(LanChatBackendApplication.class, args);
    }

    @Override
    public void run(String... args) throws Exception {
        User user = new User();
        user.setUsername("Alice");
        user.setEmail("alice@example.com");

        userRepository.save(user);
        System.out.println("✅ User saved to database!");
    }
}

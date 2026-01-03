package com.lanchat.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.lanchat.backend.model.User;

public interface UserRepository extends JpaRepository<User, Long> {
}

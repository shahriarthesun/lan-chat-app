package com.lanchat.backend.repository;

import com.lanchat.backend.model.FileMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface FileMessageRepository extends JpaRepository<FileMessage, Long> {

    @Query("SELECT f FROM FileMessage f WHERE " +
            "(f.sender = :user1 AND f.receiver = :user2) OR " +
            "(f.sender = :user2 AND f.receiver = :user1) " +
            "ORDER BY f.timestamp DESC")
    List<FileMessage> findFilesBetweenUsers(@Param("user1") String user1,
                                            @Param("user2") String user2);

    List<FileMessage> findBySenderAndReceiver(String sender, String receiver);
}
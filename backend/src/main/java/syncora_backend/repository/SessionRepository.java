package syncora_backend.repository;

import syncora_backend.entity.Session;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SessionRepository extends JpaRepository<Session, UUID> {

    // Find all sessions belonging to a particular user
    List<Session> findAllByUser_UserId(UUID userId);

    // Find a particular session only if it belongs to that user
    Optional<Session> findBySessionIdAndUser_UserId(
            UUID sessionId,
            UUID userId
    );
}
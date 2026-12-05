
package syncora_backend.repository;

import syncora_backend.entity.Session;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SessionRepository extends JpaRepository<Session, UUID> {

    // Find all sessions belonging to a particular user
    List<Session> findAllByUser_UserIdOrderByUpdatedAtDesc(UUID userId);

    // Find a particular session only if it belongs to that user
    Optional<Session> findBySessionIdAndUser_UserId(
            UUID sessionId,
            UUID userId
    );

    // Lock a session while assigning its next event sequence number
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Session s WHERE s.sessionId = :sessionId AND s.user.userId = :userId")
    Optional<Session> findBySessionIdAndUser_UserIdForUpdate(
            @Param("sessionId") UUID sessionId,
            @Param("userId") UUID userId
    );
}

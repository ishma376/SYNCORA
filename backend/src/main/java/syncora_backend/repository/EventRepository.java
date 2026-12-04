
package syncora_backend.repository;

import syncora_backend.entity.Event;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID> {

    // Find an existing event using its client-generated ID.
    boolean existsByEventId(UUID eventId);

    // Retrieve all events belonging to a particular session
    List<Event> findAllBySession_SessionId(UUID sessionId);

    // Retrieve session events in chronological order
    List<Event> findAllBySession_SessionIdOrderByCreatedAtAsc(
            UUID sessionId
    );

    // Retrieve session events in sequence-number order
    List<Event> findAllBySession_SessionIdOrderBySequenceNumberAsc(
            UUID sessionId
    );

    // Retrieve only events newer than the device's last received sequence.
    List<Event> findAllBySession_SessionIdAndSequenceNumberGreaterThanOrderBySequenceNumberAsc(
            UUID sessionId,
            Long lastSequenceNumber
    );

    // Find the highest sequence number currently used in a session
    @Query("SELECT COALESCE(MAX(e.sequenceNumber), 0) FROM Event e WHERE e.session.sessionId = :sessionId")
    Long findMaxSequenceNumberBySessionId(
            @Param("sessionId") UUID sessionId
    );
}

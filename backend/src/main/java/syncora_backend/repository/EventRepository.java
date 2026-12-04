package syncora_backend.repository;

import syncora_backend.entity.Event;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID> {

    // Retrieve all events belonging to a particular session
    List<Event> findAllBySession_SessionId(UUID sessionId);

    // Retrieve session events in chronological order
    List<Event> findAllBySession_SessionIdOrderByCreatedAtAsc(
            UUID sessionId
    );
}
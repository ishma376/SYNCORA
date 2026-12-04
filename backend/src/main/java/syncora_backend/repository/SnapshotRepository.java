package syncora_backend.repository;

import syncora_backend.entity.Snapshot;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SnapshotRepository extends JpaRepository<Snapshot, UUID> {

    // Retrieve all snapshots belonging to a session
    List<Snapshot> findAllBySession_SessionId(UUID sessionId);

    // Retrieve snapshots from oldest to newest
    List<Snapshot> findAllBySession_SessionIdOrderByCreatedAtAsc(
            UUID sessionId
    );

    // Retrieve the latest snapshot
    List<Snapshot> findTop10BySession_SessionIdOrderByCreatedAtDesc(
            UUID sessionId
    );
}
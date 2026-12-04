package syncora_backend.service;

import syncora_backend.entity.Session;
import syncora_backend.entity.Snapshot;

import syncora_backend.repository.SessionRepository;
import syncora_backend.repository.SnapshotRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class SnapshotService {

    private final SnapshotRepository snapshotRepository;
    private final SessionRepository sessionRepository;

    public SnapshotService(
            SnapshotRepository snapshotRepository,
            SessionRepository sessionRepository) {

        this.snapshotRepository = snapshotRepository;
        this.sessionRepository = sessionRepository;
    }

    // Save a workspace snapshot
    @Transactional
    public Snapshot createSnapshot(
            UUID userId,
            UUID sessionId,
            String snapshotData) {

        Session session = sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        Snapshot snapshot = new Snapshot();
        snapshot.setSession(session);
        snapshot.setSnapshotData(snapshotData);

        return snapshotRepository.save(snapshot);
    }

    // Retrieve all snapshots belonging to a session
    @Transactional(readOnly = true)
    public List<Snapshot> getSessionSnapshots(
            UUID sessionId,
            UUID userId) {

        sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        return snapshotRepository
                .findAllBySession_SessionIdOrderByCreatedAtAsc(
                        sessionId
                );
    }

    // Retrieve the latest snapshot
    @Transactional(readOnly = true)
    public Snapshot getLatestSnapshot(
            UUID sessionId,
            UUID userId) {

        sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        List<Snapshot> snapshots =
                snapshotRepository
                        .findTop10BySession_SessionIdOrderByCreatedAtDesc(
                                sessionId
                        );

        if (snapshots.isEmpty()) {
            throw new IllegalArgumentException(
                    "No snapshots found for this session."
            );
        }

        return snapshots.get(0);
    }
}
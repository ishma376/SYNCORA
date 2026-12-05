package syncora_backend.service;

import syncora_backend.entity.Event;
import syncora_backend.entity.Session;
import syncora_backend.entity.Snapshot;

import syncora_backend.repository.SessionRepository;
import syncora_backend.repository.SnapshotRepository;
import syncora_backend.repository.EventRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class SnapshotService {

    private final SnapshotRepository snapshotRepository;
    private final SessionRepository sessionRepository;
    private final EventRepository eventRepository;

    public SnapshotService(
            SnapshotRepository snapshotRepository,
            SessionRepository sessionRepository,
            EventRepository eventRepository) {

        this.snapshotRepository = snapshotRepository;
        this.sessionRepository = sessionRepository;
        this.eventRepository = eventRepository;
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

        Long latestSequenceNumber =
                eventRepository.findMaxSequenceNumberBySessionId(sessionId);

        snapshot.setSequenceNumber(latestSequenceNumber);

        // Update the session's last activity time.
        session.touch();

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

    // Retrieve events created after a particular snapshot.
    @Transactional(readOnly = true)
    public List<Event> getEventsAfterSnapshot(
            UUID sessionId,
            UUID userId,
            Long lastSequenceNumber) {

        // Verify that this session belongs to the logged-in user.
        sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        // Retrieve only events newer than the snapshot.
        return eventRepository
                .findAllBySession_SessionIdAndSequenceNumberGreaterThanOrderBySequenceNumberAsc(
                        sessionId,
                        lastSequenceNumber
                );
    }
}
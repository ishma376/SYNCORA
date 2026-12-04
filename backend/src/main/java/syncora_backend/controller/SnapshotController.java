package syncora_backend.controller;

import syncora_backend.dto.CreateSnapshotRequest;
import syncora_backend.entity.Snapshot;
import syncora_backend.service.SnapshotService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/snapshots")
public class SnapshotController {

    private final SnapshotService snapshotService;

    public SnapshotController(SnapshotService snapshotService) {
        this.snapshotService = snapshotService;
    }

    // Create a new workspace snapshot
    @PostMapping
    public ResponseEntity<?> createSnapshot(
            @Valid @RequestBody CreateSnapshotRequest request,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            Snapshot snapshot = snapshotService.createSnapshot(
                    userId,
                    request.getSessionId(),
                    request.getSnapshotData()
            );

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(toResponse(snapshot));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Retrieve all snapshots for a session
    @GetMapping("/session/{sessionId}")
    public ResponseEntity<?> getSessionSnapshots(
            @PathVariable UUID sessionId,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            List<Map<String, Object>> snapshots =
                    snapshotService.getSessionSnapshots(sessionId, userId)
                            .stream()
                            .map(this::toResponse)
                            .toList();

            return ResponseEntity.ok(snapshots);

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Retrieve the latest snapshot for a session
    @GetMapping("/session/{sessionId}/latest")
    public ResponseEntity<?> getLatestSnapshot(
            @PathVariable UUID sessionId,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            Snapshot snapshot = snapshotService.getLatestSnapshot(
                    sessionId,
                    userId
            );

            return ResponseEntity.ok(toResponse(snapshot));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Restore a workspace using its latest snapshot and subsequent events.
    @GetMapping("/session/{sessionId}/restore")
    public ResponseEntity<?> restoreWorkspace(
            @PathVariable UUID sessionId,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            // Retrieve the latest snapshot.
            Snapshot snapshot = snapshotService.getLatestSnapshot(
                    sessionId,
                    userId
            );

            // Get the sequence number represented by the snapshot.
            Long lastSequenceNumber = snapshot.getSequenceNumber() != null
                    ? snapshot.getSequenceNumber()
                    : 0L;

            // Retrieve only events created after the snapshot.
            List<Map<String, Object>> events =
                    snapshotService.getEventsAfterSnapshot(
                            sessionId,
                            userId,
                            lastSequenceNumber
                    )
                    .stream()
                    .map(this::eventToResponse)
                    .toList();

            // Return the snapshot and events together.
            return ResponseEntity.ok(
                    Map.of(
                            "snapshot", toResponse(snapshot),
                            "events", events
                    )
            );

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Prepare a safe snapshot response
    private Map<String, Object> toResponse(Snapshot snapshot) {

        return Map.of(
                "snapshotId", snapshot.getSnapshotId(),
                "sessionId", snapshot.getSession().getSessionId(),
                "snapshotData", snapshot.getSnapshotData(),
                "sequenceNumber",
                snapshot.getSequenceNumber() != null
                        ? snapshot.getSequenceNumber()
                        : 0L,
                "createdAt", snapshot.getCreatedAt()
        );
    }

    // Prepare a safe event response.
    private Map<String, Object> eventToResponse(
            syncora_backend.entity.Event event) {

        return Map.of(
                "eventId", event.getEventId(),
                "sessionId", event.getSession().getSessionId(),
                "deviceId", event.getDevice().getDeviceId(),
                "eventType", event.getEventType(),
                "eventData", event.getEventData(),
                "sequenceNumber", event.getSequenceNumber(),
                "createdAt", event.getCreatedAt()
        );
    }
}
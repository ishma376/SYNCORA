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

    // Prepare a safe snapshot response
    private Map<String, Object> toResponse(Snapshot snapshot) {

        return Map.of(
                "snapshotId", snapshot.getSnapshotId(),
                "sessionId", snapshot.getSession().getSessionId(),
                "snapshotData", snapshot.getSnapshotData(),
                "createdAt", snapshot.getCreatedAt()
        );
    }
}
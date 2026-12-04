package syncora_backend.controller;

import syncora_backend.dto.CreateSessionRequest;
import syncora_backend.entity.Session;
import syncora_backend.service.SessionService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    // Create a new workspace session
    @PostMapping
    public ResponseEntity<?> createSession(
            @Valid @RequestBody CreateSessionRequest request,
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        Session session = sessionService.createSession(
                userId,
                request.getSessionName()
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(
                Map.of(
                        "message", "Workspace session created successfully",
                        "sessionId", session.getSessionId(),
                        "sessionName", session.getSessionName(),
                        "status", session.getStatus(),
                        "createdAt", session.getCreatedAt()
                )
        );
    }

    // Get all sessions belonging to the logged-in user
    @GetMapping
    public ResponseEntity<?> getUserSessions(
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        List<Session> sessions =
                sessionService.getUserSessions(userId);

        List<Map<String, Object>> response = sessions.stream()
                .map(session -> Map.<String, Object>of(
                        "sessionId", session.getSessionId(),
                        "sessionName", session.getSessionName(),
                        "status", session.getStatus(),
                        "createdAt", session.getCreatedAt(),
                        "updatedAt", session.getUpdatedAt()
                ))
                .toList();

        return ResponseEntity.ok(response);
    }

    // Get one session, only if it belongs to the logged-in user
    @GetMapping("/{sessionId}")
    public ResponseEntity<?> getSession(
            @PathVariable UUID sessionId,
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        Session session = sessionService.getSession(
                sessionId,
                userId
        );

        return ResponseEntity.ok(
                Map.of(
                        "sessionId", session.getSessionId(),
                        "sessionName", session.getSessionName(),
                        "status", session.getStatus(),
                        "createdAt", session.getCreatedAt(),
                        "updatedAt", session.getUpdatedAt()
                )
        );
    }
}
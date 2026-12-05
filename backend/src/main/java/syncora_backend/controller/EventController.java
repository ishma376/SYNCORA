package syncora_backend.controller;

import syncora_backend.dto.CreateEventRequest;
import syncora_backend.entity.Event;
import syncora_backend.service.EventService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    // Record a new event
    @PostMapping
    public ResponseEntity<?> createEvent(
            @Valid @RequestBody CreateEventRequest request,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            Event event = eventService.createEvent(
                    userId,
                    request.getSessionId(),
                    request.getDeviceId(),
                    request.getEventType(),
                    request.getEventData(),
                    request.getClientEventId()
            );

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(toResponse(event));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Retrieve all events belonging to a session
    @GetMapping("/session/{sessionId}")
    public ResponseEntity<?> getSessionEvents(
            @PathVariable UUID sessionId,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            List<Map<String, Object>> events =
                    eventService.getSessionEvents(sessionId, userId)
                            .stream()
                            .map(this::toResponse)
                            .toList();

            return ResponseEntity.ok(events);

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Retrieve only events missed by a device.
    @GetMapping("/session/{sessionId}/missing")
    public ResponseEntity<?> getMissingEvents(
            @PathVariable UUID sessionId,
            @RequestParam(defaultValue = "0") Long afterSequence,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            List<Map<String, Object>> events =
                    eventService.getMissingEvents(
                            sessionId,
                            userId,
                            afterSequence
                    )
                    .stream()
                    .map(this::toResponse)
                    .toList();

            return ResponseEntity.ok(events);

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Prepare a safe event response
    private Map<String, Object> toResponse(Event event) {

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
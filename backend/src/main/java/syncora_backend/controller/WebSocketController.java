
package syncora_backend.controller;

import syncora_backend.dto.WebSocketEventRequest;
import syncora_backend.entity.Event;
import syncora_backend.service.EventService;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;

import java.util.UUID;

@Controller
public class WebSocketController {

    private final EventService eventService;
    private final SimpMessagingTemplate messagingTemplate;

    public WebSocketController(
            EventService eventService,
            SimpMessagingTemplate messagingTemplate) {

        this.eventService = eventService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/sync/{sessionId}")
    public void handleWorkspaceEvent(
            @DestinationVariable UUID sessionId,
            WebSocketEventRequest request,
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        if (!sessionId.equals(request.getSessionId())) {
            throw new IllegalArgumentException(
                    "Session ID in destination and request do not match."
            );
        }

        Event savedEvent = eventService.createEvent(
                userId,
                request.getSessionId(),
                request.getDeviceId(),
                request.getEventType(),
                request.getEventData(),
                request.getClientEventId()
        );

        messagingTemplate.convertAndSend(
                "/topic/sessions/" + sessionId,
                savedEvent
        );

        // Send confirmation to the device that submitted the event
        messagingTemplate.convertAndSendToUser(
                userId.toString(),
                "/queue/sync-status",
                savedEvent
        );
    }
}

package syncora_backend.service;

import syncora_backend.entity.Device;
import syncora_backend.entity.Event;
import syncora_backend.entity.Session;

import syncora_backend.repository.DeviceRepository;
import syncora_backend.repository.EventRepository;
import syncora_backend.repository.SessionRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final SessionRepository sessionRepository;
    private final DeviceRepository deviceRepository;

    public EventService(
            EventRepository eventRepository,
            SessionRepository sessionRepository,
            DeviceRepository deviceRepository) {

        this.eventRepository = eventRepository;
        this.sessionRepository = sessionRepository;
        this.deviceRepository = deviceRepository;
    }

    // Record a new workspace event with an automatic sequence number
    @Transactional
    public Event createEvent(
            UUID userId,
            UUID sessionId,
            UUID deviceId,
            String eventType,
            String eventData) {

        // Lock the session to prevent duplicate sequence numbers
        Session session = sessionRepository
                .findBySessionIdAndUser_UserIdForUpdate(
                        sessionId,
                        userId
                )
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        // Verify that the device belongs to this user
        Device device = deviceRepository
                .findByDeviceIdAndUser_UserId(deviceId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Device not found or access denied."
                    )
                );

        // Find the current highest sequence number
        Long currentSequence = eventRepository
                .findMaxSequenceNumberBySessionId(sessionId);

        // Assign the next sequence number
        Event event = new Event();
        event.setSession(session);
        event.setDevice(device);
        event.setEventType(eventType);
        event.setEventData(eventData);
        event.setSequenceNumber(currentSequence + 1);

        return eventRepository.save(event);
    }

    // Retrieve all events belonging to a session in sequence order
    @Transactional(readOnly = true)
    public List<Event> getSessionEvents(
            UUID sessionId,
            UUID userId) {

        sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        return eventRepository
                .findAllBySession_SessionIdOrderBySequenceNumberAsc(
                        sessionId
                );
    }
}

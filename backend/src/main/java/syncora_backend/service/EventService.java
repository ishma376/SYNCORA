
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

    // Keep the original method for backward compatibility.
    @Transactional
    public Event createEvent(
            UUID userId,
            UUID sessionId,
            UUID deviceId,
            String eventType,
            String eventData) {

        return createEvent(
                userId,
                sessionId,
                deviceId,
                eventType,
                eventData,
                null
        );
    }

    // Create an event or return the existing event if it was already saved.
    @Transactional
    public Event createEvent(
            UUID userId,
            UUID sessionId,
            UUID deviceId,
            String eventType,
            String eventData,
            UUID clientEventId) {

        // Lock the session to prevent duplicate sequence numbers.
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

        // Verify that the device belongs to this user.
        Device device = deviceRepository
                .findByDeviceIdAndUser_UserId(deviceId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Device not found or access denied."
                    )
                );

        if ("VIEWER".equals(device.getAccessLevel())) {
            throw new IllegalArgumentException(
                    "This device has view-only access.");
        }

        // Check whether this client-generated event ID already exists.
        if (clientEventId != null) {

            var existingEvent = eventRepository.findById(clientEventId);

            if (existingEvent.isPresent()) {

                Event savedEvent = existingEvent.get();

                boolean sameSession = savedEvent.getSession()
                        .getSessionId().equals(sessionId);

                boolean sameDevice = savedEvent.getDevice()
                        .getDeviceId().equals(deviceId);

                boolean sameType = savedEvent.getEventType()
                        .equals(eventType);

                boolean sameData = savedEvent.getEventData()
                        .equals(eventData);

                if (sameSession && sameDevice && sameType && sameData) {
                    // This is a retry of an already-saved event.
                    return savedEvent;
                }

                throw new IllegalArgumentException(
                        "Client event ID was already used for a different event."
                );
            }
        }

        // Find the current highest sequence number.
        Long currentSequence = eventRepository
                .findMaxSequenceNumberBySessionId(sessionId);

        // Create the new event.
        Event event = new Event();

        if (clientEventId != null) {
            event.setEventId(clientEventId);
        }

        event.setSession(session);
        event.setDevice(device);
        event.setEventType(eventType);
        event.setEventData(eventData);
        event.setSequenceNumber(currentSequence + 1);

        // Update the session's last activity time.
        session.touch();

        return eventRepository.save(event);
    }

    // Retrieve all events belonging to a session in sequence order.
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

    // Retrieve only events missed by a device.
    @Transactional(readOnly = true)
    public List<Event> getMissingEvents(
            UUID sessionId,
            UUID userId,
            Long lastSequenceNumber) {

        // Verify that the session belongs to the logged-in user.
        sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );

        // Retrieve only newer events in sequence order.
        return eventRepository
                .findAllBySession_SessionIdAndSequenceNumberGreaterThanOrderBySequenceNumberAsc(
                        sessionId,
                        lastSequenceNumber
                );
    }
}

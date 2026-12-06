package syncora_backend.service;

import syncora_backend.entity.Device;
import syncora_backend.entity.Session;
import syncora_backend.repository.DeviceRepository;
import syncora_backend.repository.EventRepository;
import syncora_backend.repository.SessionRepository;
import syncora_backend.repository.UserRepository;

import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class DeviceAccessControlTest {

    @Test
    void updateAccessLevelRejectsUnsupportedLevels() {
        DeviceRepository deviceRepository = mock(DeviceRepository.class);
        DeviceService deviceService = new DeviceService(
                deviceRepository,
                mock(UserRepository.class)
        );

        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> deviceService.updateAccessLevel(
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        "ADMIN"
                )
        );

        assertEquals(
                "Access level must be EDITOR or VIEWER.",
                exception.getMessage()
        );
        verifyNoInteractions(deviceRepository);
    }

    @Test
    void updateAccessLevelPersistsForAnOwnedDevice() {
        UUID deviceId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        DeviceRepository deviceRepository = mock(DeviceRepository.class);
        Device device = mock(Device.class);
        when(deviceRepository.findByDeviceIdAndUser_UserId(deviceId, userId))
                .thenReturn(Optional.of(device));
        when(deviceRepository.save(device)).thenReturn(device);

        DeviceService deviceService = new DeviceService(
                deviceRepository,
                mock(UserRepository.class)
        );

        Device updated = deviceService.updateAccessLevel(
                deviceId,
                userId,
                "VIEWER"
        );

        verify(device).setAccessLevel("VIEWER");
        assertSame(device, updated);
    }

    @Test
    void viewerDevicesCannotCreateWorkspaceEvents() {
        UUID userId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        UUID deviceId = UUID.randomUUID();
        SessionRepository sessionRepository = mock(SessionRepository.class);
        DeviceRepository deviceRepository = mock(DeviceRepository.class);
        EventRepository eventRepository = mock(EventRepository.class);
        Device device = mock(Device.class);

        when(sessionRepository.findBySessionIdAndUser_UserIdForUpdate(
                sessionId,
                userId
        )).thenReturn(Optional.of(mock(Session.class)));
        when(deviceRepository.findByDeviceIdAndUser_UserId(deviceId, userId))
                .thenReturn(Optional.of(device));
        when(device.getAccessLevel()).thenReturn("VIEWER");

        EventService eventService = new EventService(
                eventRepository,
                sessionRepository,
                deviceRepository
        );

        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> eventService.createEvent(
                        userId,
                        sessionId,
                        deviceId,
                        "WORKSPACE_UPDATED",
                        "{}",
                        null
                )
        );

        assertEquals(
                "This device has view-only access.",
                exception.getMessage()
        );
        verifyNoInteractions(eventRepository);
    }
}

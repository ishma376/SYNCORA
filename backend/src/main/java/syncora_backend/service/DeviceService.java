package syncora_backend.service;

import syncora_backend.entity.Device;
import syncora_backend.entity.User;
import syncora_backend.repository.DeviceRepository;
import syncora_backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class DeviceService {

    private final DeviceRepository deviceRepository;
    private final UserRepository userRepository;

    public DeviceService(
            DeviceRepository deviceRepository,
            UserRepository userRepository) {

        this.deviceRepository = deviceRepository;
        this.userRepository = userRepository;
    }

    // Register a new device for a user
    @Transactional
    public Device registerDevice(
            UUID userId,
            String deviceName,
            String deviceType) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                    new IllegalArgumentException("User not found.")
                );

        Device device = new Device();
        device.setUser(user);
        device.setDeviceName(deviceName);
        device.setDeviceType(deviceType);

        return deviceRepository.save(device);
    }

    // Retrieve all devices belonging to a user
    @Transactional(readOnly = true)
    public List<Device> getUserDevices(UUID userId) {

        return deviceRepository.findAllByUser_UserId(userId);
    }

    // Retrieve one device only if it belongs to that user
    @Transactional(readOnly = true)
    public Device getDevice(UUID deviceId, UUID userId) {

        return deviceRepository
                .findByDeviceIdAndUser_UserId(deviceId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Device not found or access denied."
                    )
                );
    }

    @Transactional
    public Device updateAccessLevel(
            UUID deviceId,
            UUID userId,
            String accessLevel) {

        if (!"EDITOR".equals(accessLevel) && !"VIEWER".equals(accessLevel)) {
            throw new IllegalArgumentException(
                    "Access level must be EDITOR or VIEWER.");
        }

        Device device = deviceRepository
                .findByDeviceIdAndUser_UserId(deviceId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Device not found or access denied."));

        device.setAccessLevel(accessLevel);

        return deviceRepository.save(device);
    }
}
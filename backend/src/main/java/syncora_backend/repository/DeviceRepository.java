package syncora_backend.repository;

import syncora_backend.entity.Device;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DeviceRepository extends JpaRepository<Device, UUID> {

    // Find all devices registered by a particular user
    List<Device> findAllByUser_UserId(UUID userId);

    // Find a particular device only if it belongs to that user
    Optional<Device> findByDeviceIdAndUser_UserId(
            UUID deviceId,
            UUID userId
    );
}
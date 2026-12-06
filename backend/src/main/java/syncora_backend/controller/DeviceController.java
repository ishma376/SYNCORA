package syncora_backend.controller;

import syncora_backend.dto.RegisterDeviceRequest;
import syncora_backend.entity.Device;
import syncora_backend.service.DeviceService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.LinkedHashMap;

@RestController
@RequestMapping("/api/devices")
public class DeviceController {

    private final DeviceService deviceService;

    public DeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    // Register a new device
    @PostMapping
    public ResponseEntity<?> registerDevice(
            @Valid @RequestBody RegisterDeviceRequest request,
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        Device device = deviceService.registerDevice(
                userId,
                request.getDeviceName(),
                request.getDeviceType()
        );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(toResponse(device));
    }

    // Get all devices belonging to the logged-in user
    @GetMapping
    public ResponseEntity<?> getUserDevices(
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        List<Device> devices =
                deviceService.getUserDevices(userId);

        List<Map<String, Object>> response = devices.stream()
                .map(this::toResponse)
                .toList();

        return ResponseEntity.ok(response);
    }

    // Get one device belonging to the logged-in user
    @GetMapping("/{deviceId}")
    public ResponseEntity<?> getDevice(
            @PathVariable UUID deviceId,
            Authentication authentication) {

        UUID userId = UUID.fromString(authentication.getName());

        Device device = deviceService.getDevice(deviceId, userId);

        return ResponseEntity.ok(toResponse(device));
    }

    @PutMapping("/{deviceId}/access")
    public ResponseEntity<?> updateAccess(
            @PathVariable UUID deviceId,
            @RequestBody Map<String, String> body,
            Authentication authentication) {

        try {
            UUID userId = UUID.fromString(authentication.getName());

            Device device = deviceService.updateAccessLevel(
                    deviceId, userId, body.get("accessLevel"));

            return ResponseEntity.ok(toResponse(device));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // Convert Device entity into a safe API response
    private Map<String, Object> toResponse(Device device) {

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("deviceId", device.getDeviceId());
        response.put("deviceName", device.getDeviceName());
        response.put("deviceType", device.getDeviceType());
        response.put("accessLevel", device.getAccessLevel());
        response.put("createdAt", device.getCreatedAt());
        response.put("lastSeenAt", device.getLastSeenAt());

        return response;
    }
}
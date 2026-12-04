package syncora_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class RegisterDeviceRequest {

    @NotBlank(message = "Device name is required")
    @Size(max = 150, message = "Device name cannot exceed 150 characters")
    private String deviceName;

    @Size(max = 50, message = "Device type cannot exceed 50 characters")
    private String deviceType;

    public RegisterDeviceRequest() {
    }

    public String getDeviceName() {
        return deviceName;
    }

    public void setDeviceName(String deviceName) {
        this.deviceName = deviceName;
    }

    public String getDeviceType() {
        return deviceType;
    }

    public void setDeviceType(String deviceType) {
        this.deviceType = deviceType;
    }
}
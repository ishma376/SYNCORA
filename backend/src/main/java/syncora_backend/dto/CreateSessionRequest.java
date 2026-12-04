package syncora_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateSessionRequest {

    @NotBlank(message = "Session name is required")
    @Size(max = 150, message = "Session name cannot exceed 150 characters")
    private String sessionName;

    public CreateSessionRequest() {
    }

    public String getSessionName() {
        return sessionName;
    }

    public void setSessionName(String sessionName) {
        this.sessionName = sessionName;
    }
}
package syncora_backend.controller;

import syncora_backend.dto.RegisterRequest;
import syncora_backend.dto.LoginRequest;
import syncora_backend.entity.User;
import syncora_backend.service.UserService;
import syncora_backend.service.AuthService;
import syncora_backend.service.JwtService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final AuthService authService;
    private final JwtService jwtService;

    public AuthController(
            UserService userService,
            AuthService authService,
            JwtService jwtService) {

        this.userService = userService;
        this.authService = authService;
        this.jwtService = jwtService;
    }

    // REGISTRATION
    @PostMapping("/register")
    public ResponseEntity<?> register(
            @Valid @RequestBody RegisterRequest request) {

        try {
            User user = userService.registerUser(
                request.getEmail(),
                request.getPassword()
            );

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(Map.of(
                        "message", "Account registered successfully",
                        "userId", user.getUserId(),
                        "email", user.getEmail()
                    ));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of("message", exception.getMessage()));
        }
    }

    // LOGIN
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @Valid @RequestBody LoginRequest request) {

        try {
            User user = authService.authenticate(
                request.getEmail(),
                request.getPassword()
            );

            String token = jwtService.generateToken(
                user.getUserId(),
                user.getEmail()
            );

            return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "userId", user.getUserId(),
                "email", user.getEmail(),
                "token", token
            ));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", exception.getMessage()));
        }
    }
}
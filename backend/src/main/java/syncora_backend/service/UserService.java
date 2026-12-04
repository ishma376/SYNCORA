package syncora_backend.service;

import syncora_backend.entity.User;
import syncora_backend.repository.UserRepository;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = new BCryptPasswordEncoder();
    }

    public User registerUser(String email, String password) {

        // Check whether this email is already registered
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException(
                "An account with this email already exists."
            );
        }

        // Create a new user
        User user = new User();
        user.setEmail(email);

        // Hash the password before saving it
        user.setPasswordHash(passwordEncoder.encode(password));

        // Save the user in PostgreSQL
        return userRepository.save(user);
    }
}
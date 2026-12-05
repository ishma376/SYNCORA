package syncora_backend.service;

import syncora_backend.entity.Session;
import syncora_backend.entity.User;
import syncora_backend.repository.SessionRepository;
import syncora_backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class SessionService {

    private final SessionRepository sessionRepository;
    private final UserRepository userRepository;

    public SessionService(
            SessionRepository sessionRepository,
            UserRepository userRepository) {

        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public Session createSession(UUID userId, String sessionName) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                    new IllegalArgumentException("User not found.")
                );

        Session session = new Session();
        session.setUser(user);
        session.setSessionName(sessionName);

        return sessionRepository.save(session);
    }

    @Transactional(readOnly = true)
    public List<Session> getUserSessions(UUID userId) {

        return sessionRepository.findAllByUser_UserIdOrderByUpdatedAtDesc(userId);
    }

    @Transactional(readOnly = true)
    public Session getSession(UUID sessionId, UUID userId) {

        return sessionRepository
                .findBySessionIdAndUser_UserId(sessionId, userId)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Session not found or access denied."
                    )
                );
    }
}
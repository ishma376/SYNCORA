
package syncora_backend.config;

import syncora_backend.service.JwtService;
import syncora_backend.service.SessionService;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final SessionService sessionService;

    private static final Pattern SESSION_TOPIC_PATTERN =
            Pattern.compile("^/topic/sessions/([0-9a-fA-F-]{36})$");

    public WebSocketAuthInterceptor(
            JwtService jwtService,
            SessionService sessionService
    ) {
        this.jwtService = jwtService;
        this.sessionService = sessionService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(
                        message,
                        StompHeaderAccessor.class
                );

        if (accessor == null) {
            return message;
        }

        // Authenticate the WebSocket connection.
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {

            String authorization =
                    accessor.getFirstNativeHeader("Authorization");

            if (authorization == null ||
                    !authorization.startsWith("Bearer ")) {
                throw new AccessDeniedException(
                        "Missing or invalid authorization token"
                );
            }

            String token = authorization.substring(7);

            if (!jwtService.isTokenValid(token)) {
                throw new AccessDeniedException(
                        "Invalid or expired JWT token"
                );
            }

            String userId = jwtService.extractUserId(token);

            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            userId,
                            null,
                            Collections.emptyList()
                    );

            accessor.setUser(authentication);
        }

        // Verify ownership before allowing subscriptions.
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {

            if (accessor.getUser() == null) {
                throw new AccessDeniedException(
                        "Authentication required"
                );
            }

            String destination = accessor.getDestination();

            if (destination == null) {
                throw new AccessDeniedException(
                        "Invalid subscription destination"
                );
            }

            // Allow private synchronization confirmations.
            if ("/user/queue/sync-status".equals(destination)) {
                return message;
            }

            // Workspace subscriptions must belong to the authenticated user.
            Matcher matcher =
                    SESSION_TOPIC_PATTERN.matcher(destination);

            if (!matcher.matches()) {
                throw new AccessDeniedException(
                        "Subscription destination not permitted"
                );
            }

            try {
                UUID sessionId = UUID.fromString(matcher.group(1));

                UUID userId = UUID.fromString(
                        accessor.getUser().getName()
                );

                // Throws an exception if this session does not belong
                // to the authenticated user.
                sessionService.getSession(sessionId, userId);

            } catch (RuntimeException exception) {
                throw new AccessDeniedException(
                        "You are not authorized to access this session"
                );
            }
        }

        return message;
    }
}

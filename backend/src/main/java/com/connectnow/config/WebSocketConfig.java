package com.connectnow.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import com.connectnow.websocket.JwtChannelInterceptor;
import com.connectnow.websocket.ConversationSubscriptionInterceptor;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtChannelInterceptor jwtChannelInterceptor;
    private final ConversationSubscriptionInterceptor subscriptionInterceptor;

    public WebSocketConfig(
            JwtChannelInterceptor jwtChannelInterceptor,
            ConversationSubscriptionInterceptor subscriptionInterceptor) {

        this.jwtChannelInterceptor = jwtChannelInterceptor;
        this.subscriptionInterceptor = subscriptionInterceptor;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {

        config.enableSimpleBroker("/topic", "/queue");

        config.setApplicationDestinationPrefixes("/app");

        config.setUserDestinationPrefix("/user");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {

        String frontendUrl = System.getenv().getOrDefault(
                "FRONTEND_URL",
                "http://localhost:5173"
        );

        registry.addEndpoint("/ws")
                .setAllowedOrigins(
                        "http://localhost:5173",
                        "http://192.168.1.17:5173",
                        frontendUrl
                );
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {

        registration.interceptors(
                jwtChannelInterceptor,
                subscriptionInterceptor
        );
    }
}
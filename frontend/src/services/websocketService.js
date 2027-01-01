
import { Client } from "@stomp/stompjs";

const WEBSOCKET_URL =
    import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";

export const createWebSocketClient = ({
    token,
    onConnect,
    onError
}) => {
    const client = new Client({
        brokerURL: WEBSOCKET_URL,

        connectHeaders: {
            Authorization: `Bearer ${token}`
        },

        reconnectDelay: 5000,

        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,

        debug: () => {},

        onConnect: (frame) => {
            console.log("Syncore WebSocket connected");
            onConnect?.(frame);
        },

        onStompError: (frame) => {
            console.error(
                "STOMP error:",
                frame.headers["message"],
                frame.body
            );

            onError?.(frame);
        },

        onWebSocketError: (error) => {
            console.error("WebSocket connection error:", error);
            onError?.(error);
        },

        onWebSocketClose: () => {
            console.log("Syncore WebSocket disconnected");
        }
    });
    // Check whether the WebSocket is ready to send data.
const canSend = () => {
    return (
        client.connected &&
        client.webSocket?.readyState === WebSocket.OPEN
    );
};

    // CONNECT WEBSOCKET
    const connect = () => {
        if (!token) {
            console.error("JWT token is missing");
            return;
        }

        client.activate();
    };

    // SUBSCRIBE TO CONVERSATION
    const subscribeToConversation = (
        conversationId,
        onMessage
    ) => {
        if (!client.connected) {
            console.error("WebSocket is not connected");
            return null;
        }

        return client.subscribe(
            `/topic/conversation/${conversationId}`,
            (message) => {
                try {
                    const receivedMessage = JSON.parse(message.body);
                    onMessage?.(receivedMessage);
                } catch (error) {
                    console.error("Failed to parse message:", error);
                }
            }
        );
    };

    // SUBSCRIBE TO PRIVATE NOTIFICATIONS
const subscribeToNotifications = (onNotification) => {
    if (!client.connected) {
        console.error("WebSocket is not connected");
        return null;
    }

    return client.subscribe(
        "/user/queue/notifications",
        (message) => {
            try {
                const notification = JSON.parse(message.body);
                console.log("REAL-TIME NOTIFICATION RECEIVED:", notification);
                onNotification?.(notification);
            } catch (error) {
                console.error(
                    "Failed to parse notification:",
                    error
                );
            }
        }
    );
};

    // SUBSCRIBE TO PRIVATE CALL SIGNALS
    const subscribeToCalls = (onCallSignal) => {
        if (!client.connected) {
            console.error("WebSocket is not connected");
            return null;
        }

        return client.subscribe(
            "/user/queue/calls",
            (message) => {
                try {
                    const callSignal = JSON.parse(message.body);
                    console.log("CALL SIGNAL RECEIVED:", callSignal);
                    onCallSignal?.(callSignal);
                } catch (error) {
                    console.error("Failed to parse call signal:", error);
                }
            }
        );
    };


    // SEND CALL SIGNAL
    const sendCallSignal = (signal) => {
    if (!canSend()) {
        console.warn("WebSocket is not ready to send call signals");
        return;
    }

        if (!signal?.conversationId || !signal?.targetUserId || !signal?.type) {
            console.error("Required call signal details are missing");
            return;
        }

        client.publish({
            destination: "/app/calls.signal",
            body: JSON.stringify(signal)
        });
    };



    // SEND CHAT MESSAGE (WITH REPLY SUPPORT)
    const sendMessage = (
        conversationId,
        content,
        replyToMessageId = null
    ) => {
        if (!canSend()) {
            console.warn("WebSocket is not ready to send messages");
            return;
        }

        if (!content || !content.trim()) {
            return;
        }

        client.publish({
            destination: "/app/chat.send",
            body: JSON.stringify({
                conversationId,
                content: content.trim(),
                replyToMessageId
            })
        });
    };

    // SEND TYPING EVENTS
    const sendTyping = (conversationId, typing) => {
        if (!canSend() || !conversationId) {
        return;
    }

        client.publish({
            destination: "/app/chat.typing",
            body: JSON.stringify({
                conversationId,
                typing
            })
        });
    };

    // ACKNOWLEDGE MESSAGE DELIVERY
    const sendDelivered = (messageId) => {
        console.log("SEND DELIVERED CALLED:", messageId);

        if (!canSend()) {
            console.warn("WebSocket is not ready to send delivery receipt");
            return;
        }

        if (!messageId) {
            console.error("Message ID is missing");
            return;
        }

        client.publish({
            destination: "/app/chat.delivered",
            body: JSON.stringify({ messageId })
        });
    };

    // ACKNOWLEDGE CONVERSATION READ STATUS
    const sendRead = (conversationId) => {
        if (!canSend()) {
            console.warn("WebSocket is not ready to send read receipts");
            return;
        }

        if (!conversationId) {
            return;
        }

        client.publish({
            destination: "/app/chat.read",
            body: JSON.stringify({
                conversationId
            })
        });
    };

    // ADD MESSAGE REACTION
    const sendReaction = (messageId, emoji) => {
        if (!canSend()) {
            console.warn("WebSocket is not ready to send reactions");
            return;
        }

        if (!messageId || !emoji) {
            console.error("Message ID and emoji are required");
            return;
        }

        client.publish({
            destination: "/app/chat.reaction",
            body: JSON.stringify({
                messageId,
                emoji
            })
        });
    };

    // REMOVE MESSAGE REACTION
    const removeReaction = (messageId, emoji) => {
        if (!canSend()) {
            console.warn("WebSocket is not ready to remove reactions");
            return;
        }

        if (!messageId || !emoji) {
            console.error("Message ID and emoji are required");
            return;
        }

        client.publish({
            destination: "/app/chat.reaction.remove",
            body: JSON.stringify({
                messageId,
                emoji
            })
        });
    };

    // EDIT MESSAGE (REAL-TIME)
    const sendEditMessage = (messageId, content) => {
        if (!canSend()) {
            console.warn("WebSocket is not ready to edit messages");
            return;
        }

        if (!messageId || !content || !content.trim()) {
            console.error("Message ID and content are required");
            return;
        }

        client.publish({
            destination: "/app/chat.edit",
            body: JSON.stringify({
                messageId,
                content: content.trim()
            })
        });
    };

    // DELETE MESSAGE (REAL-TIME)
    const sendDeleteMessage = (messageId) => {
        if (!canSend()) {
            console.warn("WebSocket is not ready to delete messages");
            return;
        }

        if (!messageId) {
            console.error("Message ID is required");
            return;
        }

        client.publish({
            destination: "/app/chat.delete",
            body: JSON.stringify({
                messageId
            })
        });
    };

    // DISCONNECT WEBSOCKET
const disconnect = async () => {
    if (client.active) {
        await client.deactivate();
    }
};

    return {
        client,
        connect,
        subscribeToConversation,
        subscribeToNotifications,
        subscribeToCalls,
        sendCallSignal,
        sendMessage,
        sendTyping,
        sendDelivered,
        sendRead,
        sendReaction,
        removeReaction,
        sendEditMessage,
        sendDeleteMessage,
        disconnect
    };
};

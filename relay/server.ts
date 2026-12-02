/**
 * Aloha WebSocket Relay
 *
 * Server-side relay for encrypted Aloha messages,
 * friend-request envelopes, friend-request acceptance envelopes,
 * and messaging-session handshake envelopes.
 *
 * The relay only routes data between peers.
 *
 * The server must NEVER receive:
 * - private keys
 * - shared secrets
 * - message encryption keys
 * - plaintext messages
 *
 * Offline messages, friend requests, and messaging-session
 * handshakes are temporarily kept in memory until the
 * recipient reconnects.
 *
 * Persistent server-side storage will be added later.
 */

import {
WebSocketServer,
WebSocket,
} from 'ws';

const PORT = Number(
  process.env.PORT ?? process.env.ALOHA_RELAY_PORT ?? 8080,
);

type MessagePayload = {
messageId: string;
senderPeerId: string;
recipientPeerId: string;
ciphertext: string;
ratchetHeader: {
    version: 1;
    ratchetPublicKey: string;
    messageNumber: number;
    previousChainLength: number;
};
createdAt: string;
};

type FriendRequestPayload = {
senderPeerId: string;
recipientPeerId: string;
request: unknown;
};

type FriendRequestAcceptedPayload = {
kind: 'friend_request_accepted';
senderPeerId: string;
recipientPeerId: string;
acceptance: unknown;
};

type MessagingSessionPayload = {
kind:
    | 'messaging_session_init'
    | 'messaging_session_response';
senderPeerId: string;
recipientPeerId: string;
identityPublicKey: string;
ratchetPublicKey: string;
};

type PokePayload = {
    senderPeerId: string;
    recipientPeerId: string;
};

type ClientMessage =
| {
    type: 'register';
    payload: {
        peerId: string;
    };
    }
| {
    type: 'message';
    payload: MessagePayload;
    }
| {
    type: 'friend_request';
    payload: FriendRequestPayload;
    }
| {
    type: 'friend_request_accepted';
    payload: FriendRequestAcceptedPayload;
    }
| {
    type: 'messaging_session_init';
    payload: MessagingSessionPayload;
    }
| {
    type: 'messaging_session_response';
    payload: MessagingSessionPayload;
    }
| {
    type: 'poke';
    payload: PokePayload;
    };


type RelayMessage =
| {
    type: 'message';
    payload: MessagePayload;
    }
| {
    type: 'friend_request';
    payload: FriendRequestPayload;
    }
| {
    type: 'friend_request_accepted';
    payload: FriendRequestAcceptedPayload;
    }
| {
    type: 'messaging_session_init';
    payload: MessagingSessionPayload;
    }
| {
    type: 'messaging_session_response';
    payload: MessagingSessionPayload;
    }
| {
    type: 'poke';
    payload: PokePayload;
    };

type PendingPayload =
| MessagePayload
| FriendRequestPayload
| FriendRequestAcceptedPayload
| MessagingSessionPayload;

type DeliveryStatus =
| 'delivered'
| 'queued';

/**
 * A peer may now have multiple WebSocket connections.
 *
 * For example:
 *
 * peerId
 *   ├── friend-request transport
 *   └── messaging-session transport
 */
const clients = new Map<
string,
Set<WebSocket>
>();

const pendingMessages = new Map<
string,
PendingPayload[]
>();

const server =
new WebSocketServer({
    port: PORT,
});

server.on(
'connection',
(socket) => {
    let registeredPeerId:
    | string
    | null = null;

    socket.on(
    'message',
    (raw) => {
        try {
        const parsed: unknown =
            JSON.parse(
            raw.toString(),
            );

        if (
            !isClientMessage(
            parsed,
            )
        ) {
            sendError(
            socket,
            'Invalid relay message.',
            );

            return;
        }

        if (
            parsed.type ===
            'register'
        ) {
            handleRegister(
            socket,
            parsed.payload.peerId,
            () => {
                registeredPeerId =
                parsed.payload.peerId;
            },
            );

            return;
        }

        if (
            parsed.type ===
            'message'
        ) {
            handleMessage(
            socket,
            registeredPeerId,
            parsed.payload,
            );

            return;
        }

        if (
            parsed.type ===
            'friend_request'
        ) {
            handleFriendRequest(
            socket,
            registeredPeerId,
            parsed.payload,
            );

            return;
        }

        if (
            parsed.type ===
            'friend_request_accepted'
        ) {
            handleFriendRequestAccepted(
            socket,
            registeredPeerId,
            parsed.payload,
            );

            return;
        }

        if (
            parsed.type ===
            'messaging_session_init'
        ) {
            handleMessagingSession(
            socket,
            registeredPeerId,
            parsed.payload,
            'messaging_session_init',
            );

            return;
        }

        if (
            parsed.type ===
            'messaging_session_response'
        ) {
            handleMessagingSession(
            socket,
            registeredPeerId,
            parsed.payload,
            'messaging_session_response',
            );

            return;
        }

        if (parsed.type === 'poke') {
        handlePoke(
            socket,
            registeredPeerId,
            parsed.payload,
        );

        return;
        }

        } catch {
        sendError(
            socket,
            'Invalid JSON payload.',
        );
        

        }

    
        
    },
    );

    socket.on(
    'close',
    () => {
        if (
        !registeredPeerId
        ) {
        return;
        }

        const connections =
        clients.get(
            registeredPeerId,
        );

        if (!connections) {
        return;
        }

        connections.delete(
        socket,
        );

        if (
        connections.size ===
        0
        ) {
        clients.delete(
            registeredPeerId,
        );
        }
    },
    );
},
);

function handleRegister(
socket: WebSocket,
peerId: string,
onRegistered: () => void,
): void {
let connections =
    clients.get(
    peerId,
    );

if (!connections) {
    connections =
    new Set<WebSocket>();

    clients.set(
    peerId,
    connections,
    );
}

connections.add(
    socket,
);

onRegistered();

sendJson(
    socket,
    {
    type: 'registered',
    payload: {
        peerId,
    },
    },
);

deliverPendingMessages(
    peerId,
    socket,
);
}

function handlePoke(
  socket: WebSocket,
  registeredPeerId: string | null,
  payload: PokePayload,
): void {
  if (!registeredPeerId) {
    sendError(
      socket,
      'Register the peer before sending pokes.',
    );
    return;
  }

  if (payload.senderPeerId !== registeredPeerId) {
    sendError(
      socket,
      'Sender peer ID does not match the registered connection.',
    );
    return;
  }

  if (
    !payload.senderPeerId ||
    !payload.recipientPeerId ||
    payload.recipientPeerId === registeredPeerId
  ) {
    sendError(socket, 'Invalid poke recipient.');
    return;
  }

  deliverToPeer(
    payload.recipientPeerId,
    {
      type: 'poke',
      payload,
    },
  );
}

function handleMessage(
socket: WebSocket,
registeredPeerId:
    | string
    | null,
payload: MessagePayload,
): void {
if (
    !registeredPeerId
) {
    sendError(
    socket,
    'Register the peer before sending messages.',
    );

    return;
}

if (
    payload.senderPeerId !==
    registeredPeerId
) {
    sendError(
    socket,
    'Sender peer ID does not match the registered connection.',
    );

    return;
}

if (
    !isValidMessagePayload(
    payload,
    )
) {
    sendError(
    socket,
    'Invalid encrypted message.',
    );

    return;
}

if (
    payload.recipientPeerId ===
    registeredPeerId
) {
    sendError(
    socket,
    'Cannot send a message to yourself.',
    );

    return;
}

const delivered =
    deliverToPeer(
    payload.recipientPeerId,
    {
        type: 'message',
        payload,
    },
    );

if (!delivered) {
    queuePayload(
    payload.recipientPeerId,
    payload,
    );

    sendDeliveryStatus(
    socket,
    payload.messageId,
    'queued',
    );

    return;
}

sendDeliveryStatus(
    socket,
    payload.messageId,
    'delivered',
);
}

function handleFriendRequest(
socket: WebSocket,
registeredPeerId:
    | string
    | null,
payload: FriendRequestPayload,
): void {
if (
    !registeredPeerId
) {
    sendError(
    socket,
    'Register the peer before sending friend requests.',
    );

    return;
}

if (
    payload.senderPeerId !==
    registeredPeerId
) {
    sendError(
    socket,
    'Sender peer ID does not match the registered connection.',
    );

    return;
}

if (
    !isValidFriendRequestPayload(
    payload,
    )
) {
    sendError(
    socket,
    'Invalid friend request.',
    );

    return;
}

if (
    payload.recipientPeerId ===
    registeredPeerId
) {
    sendError(
    socket,
    'Cannot send a friend request to yourself.',
    );

    return;
}

const delivered =
    deliverToPeer(
    payload.recipientPeerId,
    {
        type: 'friend_request',
        payload,
    },
    );

if (!delivered) {
    queuePayload(
    payload.recipientPeerId,
    payload,
    );

    sendFriendRequestStatus(
    socket,
    payload.recipientPeerId,
    'queued',
    );

    return;
}

sendFriendRequestStatus(
    socket,
    payload.recipientPeerId,
    'delivered',
);
}

function handleFriendRequestAccepted(
socket: WebSocket,
registeredPeerId:
    | string
    | null,
payload: FriendRequestAcceptedPayload,
): void {
if (
    !registeredPeerId
) {
    sendError(
    socket,
    'Register the peer before sending friend request acceptances.',
    );

    return;
}

if (
    payload.senderPeerId !==
    registeredPeerId
) {
    sendError(
    socket,
    'Sender peer ID does not match the registered connection.',
    );

    return;
}

if (
    !isValidFriendRequestAcceptedPayload(
    payload,
    )
) {
    sendError(
    socket,
    'Invalid friend request acceptance.',
    );

    return;
}

if (
    payload.recipientPeerId ===
    registeredPeerId
) {
    sendError(
    socket,
    'Cannot send a friend request acceptance to yourself.',
    );

    return;
}

const delivered =
    deliverToPeer(
    payload.recipientPeerId,
    {
        type:
        'friend_request_accepted',
        payload,
    },
    );

if (!delivered) {
    queuePayload(
    payload.recipientPeerId,
    payload,
    );
}
}

function handleMessagingSession(
socket: WebSocket,
registeredPeerId:
    | string
    | null,
payload: MessagingSessionPayload,
type:
    | 'messaging_session_init'
    | 'messaging_session_response',
): void {
if (
    !registeredPeerId
) {
    sendError(
    socket,
    'Register the peer before establishing a messaging session.',
    );

    return;
}

if (
    payload.senderPeerId !==
    registeredPeerId
) {
    sendError(
    socket,
    'Sender peer ID does not match the registered connection.',
    );

    return;
}

if (
    !isValidMessagingSessionPayload(
    payload,
    type,
    )
) {
    sendError(
    socket,
    'Invalid messaging session handshake.',
    );

    return;
}

if (
    payload.recipientPeerId ===
    registeredPeerId
) {
    sendError(
    socket,
    'Cannot establish a messaging session with yourself.',
    );

    return;
}

const delivered =
    deliverToPeer(
    payload.recipientPeerId,
    {
        type,
        payload,
    },
    );

if (!delivered) {
    queuePayload(
    payload.recipientPeerId,
    payload,
    );
}
}

function deliverToPeer(
peerId: string,
message: RelayMessage,
): boolean {
const connections =
    clients.get(
    peerId,
    );

if (
    !connections ||
    connections.size === 0
) {
    return false;
}

let delivered =
    false;

for (
    const socket of connections
) {
    if (
    socket.readyState !==
    WebSocket.OPEN
    ) {
    continue;
    }

    const sent =
    sendJson(
        socket,
        message,
    );

    if (sent) {
    delivered = true;
    }
}

return delivered;
}

function queuePayload(
recipientPeerId: string,
payload: PendingPayload,
): void {
const existing =
    pendingMessages.get(
    recipientPeerId,
    );

if (existing) {
    existing.push(
    payload,
    );

    return;
}

pendingMessages.set(
    recipientPeerId,
    [payload],
);
}

function deliverPendingMessages(
peerId: string,
socket: WebSocket,
): void {
const messages =
    pendingMessages.get(
    peerId,
    );

if (
    !messages ||
    messages.length === 0
) {
    return;
}

const remainingMessages:
    PendingPayload[] = [];

for (
    const payload of messages
) {
    const relayMessage =
    createRelayMessage(
        payload,
    );

    const delivered =
    sendJson(
        socket,
        relayMessage,
    );

    if (!delivered) {
    remainingMessages.push(
        payload,
    );
    }
}

if (
    remainingMessages.length ===
    0
) {
    pendingMessages.delete(
    peerId,
    );

    return;
}

pendingMessages.set(
    peerId,
    remainingMessages,
);
}

function createRelayMessage(
payload: PendingPayload,
): RelayMessage {
if (
    isValidMessagePayload(
    payload,
    )
) {
    return {
    type: 'message',
    payload,
    };
}

if (
    isValidFriendRequestAcceptedPayload(
    payload,
    )
) {
    return {
    type:
        'friend_request_accepted',
    payload,
    };
}

if (
    isValidMessagingSessionPayload(
    payload,
    'messaging_session_init',
    )
) {
    return {
    type:
        'messaging_session_init',
    payload,
    };
}

if (
    isValidMessagingSessionPayload(
    payload,
    'messaging_session_response',
    )
) {
    return {
    type:
        'messaging_session_response',
    payload,
    };
}

return {
    type: 'friend_request',
    payload:
    payload as FriendRequestPayload,
};
}

function sendDeliveryStatus(
socket: WebSocket,
messageId: string,
status: DeliveryStatus,
): void {
sendJson(
    socket,
    {
    type: 'delivery_status',
    payload: {
        messageId,
        status,
    },
    },
);
}

function sendFriendRequestStatus(
socket: WebSocket,
recipientPeerId: string,
status: DeliveryStatus,
): void {
sendJson(
    socket,
    {
    type:
        'friend_request_status',
    payload: {
        recipientPeerId,
        status,
    },
    },
);
}

function isClientMessage(
value: unknown,
): value is ClientMessage {
if (
    !value ||
    typeof value !==
    'object'
) {
    return false;
}

const message =
    value as Partial<ClientMessage>;

if (
    message.type ===
    'register'
) {
    const payload =
    message.payload;

    return (
    isObject(payload) &&
    typeof payload.peerId ===
        'string' &&
    payload.peerId.length > 0
    );
}

if (
    message.type ===
    'message'
) {
    return isValidMessagePayload(
    message.payload,
    );
}

if (message.type === 'poke') {
  if (!isObject(message.payload)) {
    return false;
  }

  const payload = message.payload;

  return (
    typeof payload.senderPeerId === 'string' &&
    payload.senderPeerId.length > 0 &&
    typeof payload.recipientPeerId === 'string' &&
    payload.recipientPeerId.length > 0
  );
}

if (
    message.type ===
    'friend_request'
) {
    return isValidFriendRequestPayload(
    message.payload,
    );
}

if (
    message.type ===
    'friend_request_accepted'
) {
    return isValidFriendRequestAcceptedPayload(
    message.payload,
    );
}

if (
    message.type ===
    'messaging_session_init'
) {
    return isValidMessagingSessionPayload(
    message.payload,
    'messaging_session_init',
    );
}

if (
    message.type ===
    'messaging_session_response'
) {
    return isValidMessagingSessionPayload(
    message.payload,
    'messaging_session_response',
    );
}

return false;
}

function isValidMessagePayload(
value: unknown,
): value is MessagePayload {
if (
    !isObject(value)
) {
    return false;
}

const payload =
    value as Partial<MessagePayload>;

return (
    typeof payload.messageId ===
    'string' &&
    payload.messageId.length > 0 &&
    typeof payload.senderPeerId ===
    'string' &&
    payload.senderPeerId.length > 0 &&
    typeof payload.recipientPeerId ===
    'string' &&
    payload.recipientPeerId.length > 0 &&
    typeof payload.ciphertext ===
    'string' &&
    payload.ciphertext.length > 0 &&
    isValidRatchetHeader(
    payload.ratchetHeader,
    ) &&
    typeof payload.createdAt ===
    'string' &&
    !Number.isNaN(
    Date.parse(
        payload.createdAt,
    ),
    )
);
}

function isValidRatchetHeader(
value: unknown,
): value is MessagePayload['ratchetHeader'] {
if (
    !isObject(value)
) {
    return false;
}

const header =
    value as Partial<
    MessagePayload['ratchetHeader']
    >;

return (
    header.version === 1 &&
    typeof header.ratchetPublicKey ===
    'string' &&
    header.ratchetPublicKey.length > 0 &&
    Number.isSafeInteger(
    header.messageNumber,
    ) &&
    (
    header.messageNumber as number
    ) >= 0 &&
    Number.isSafeInteger(
    header.previousChainLength,
    ) &&
    (
    header.previousChainLength as number
    ) >= 0
);
}

function isValidFriendRequestPayload(
value: unknown,
): value is FriendRequestPayload {
if (
    !isObject(value)
) {
    return false;
}

const payload =
    value as Partial<
    FriendRequestPayload
    >;

if (
    typeof payload.senderPeerId !==
    'string' ||
    payload.senderPeerId.length ===
    0 ||
    typeof payload.recipientPeerId !==
    'string' ||
    payload.recipientPeerId.length ===
    0 ||
    !isObject(
    payload.request,
    )
) {
    return false;
}

const request =
    payload.request as Record<
    string,
    unknown
    >;

return (
    typeof request.id ===
    'string' &&
    request.id.length > 0 &&
    typeof request.peerId ===
    'string' &&
    request.peerId.length > 0 &&
    typeof request.name ===
    'string' &&
    typeof request.identityPublicKey ===
    'string' &&
    request.identityPublicKey.length >
    0 &&
    typeof request.createdAt ===
    'string' &&
    !Number.isNaN(
    Date.parse(
        request.createdAt,
    ),
    ) &&
    (
    request.avatarUri ===
        null ||
    typeof request.avatarUri ===
        'string'
    )
);
}

function isValidFriendRequestAcceptedPayload(
value: unknown,
): value is FriendRequestAcceptedPayload {
if (
    !isObject(value)
) {
    return false;
}

const payload =
    value as Partial<
    FriendRequestAcceptedPayload
    >;

if (
    payload.kind !==
    'friend_request_accepted' ||
    typeof payload.senderPeerId !==
    'string' ||
    payload.senderPeerId.length ===
    0 ||
    typeof payload.recipientPeerId !==
    'string' ||
    payload.recipientPeerId.length ===
    0 ||
    !isObject(
    payload.acceptance,
    )
) {
    return false;
}

const acceptance =
    payload.acceptance as Record<
    string,
    unknown
    >;

return (
    typeof acceptance.requestId ===
    'string' &&
    acceptance.requestId.length > 0 &&
    typeof acceptance.accepterPeerId ===
    'string' &&
    acceptance.accepterPeerId.length > 0 &&
    typeof acceptance.accepterName ===
    'string' &&
    (
    acceptance.accepterAvatarUri ===
        null ||
    typeof acceptance.accepterAvatarUri ===
        'string'
    ) &&
    typeof acceptance.accepterIdentityPublicKey ===
    'string' &&
    acceptance.accepterIdentityPublicKey.length >
    0 &&
    typeof acceptance.acceptedAt ===
    'string' &&
    !Number.isNaN(
    Date.parse(
        acceptance.acceptedAt,
    ),
    )
);
}

function isValidMessagingSessionPayload(
value: unknown,
expectedKind:
    | 'messaging_session_init'
    | 'messaging_session_response',
): value is MessagingSessionPayload {
if (
    !isObject(value)
) {
    return false;
}

const payload =
    value as Partial<
    MessagingSessionPayload
    >;

return (
    payload.kind ===
    expectedKind &&
    typeof payload.senderPeerId ===
    'string' &&
    payload.senderPeerId.length > 0 &&
    typeof payload.recipientPeerId ===
    'string' &&
    payload.recipientPeerId.length > 0 &&
    typeof payload.identityPublicKey ===
    'string' &&
    payload.identityPublicKey.length > 0 &&
    typeof payload.ratchetPublicKey ===
    'string' &&
    payload.ratchetPublicKey.length > 0
);
}

function isObject(
value: unknown,
): value is Record<
string,
unknown
> {
return (
    typeof value ===
    'object' &&
    value !== null
);
}

function sendError(
socket: WebSocket,
message: string,
): void {
sendJson(
    socket,
    {
    type: 'error',
    payload: {
        message,
    },
    },
);
}

function sendJson(
socket: WebSocket,
value: unknown,
): boolean {
if (
    socket.readyState !==
    WebSocket.OPEN
) {
    return false;
}

socket.send(
    JSON.stringify(
    value,
    ),
);

return true;
}

console.log(
`Aloha relay listening on ws://localhost:${PORT}`,
);
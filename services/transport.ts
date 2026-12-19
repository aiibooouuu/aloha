/**
 * Aloha WebSocket Transport
 *
 * Client-side transport abstraction for the Aloha messaging layer.
 *
 * The transport carries already-encrypted application messages.
 * It must never receive or transmit private keys, shared secrets,
 * message keys, or plaintext messages.
 *
 * This module does NOT implement:
 * - encryption
 * - key exchange
 * - authentication
 * - friend discovery
 * - message persistence
 * - server-side relay logic
 */

export type TransportState =
| 'disconnected'
| 'connecting'
| 'connected'
| 'registering'
| 'closing';

export type TransportMessage = {
type: string;
payload: unknown;
};

export type TransportOptions = {
url: string;
peerId?: string;
onMessage?: (
    message: TransportMessage,
) => void;
onStateChange?: (
    state: TransportState,
) => void;
onError?: (
    error: Error,
) => void;
};

export class AlohaTransport {
private socket: WebSocket | null = null;

private state: TransportState =
    'disconnected';

private readonly options: TransportOptions;
private registrationTimer: ReturnType<typeof setTimeout> | null = null;

private clearRegistrationTimer(): void {
  if (this.registrationTimer) {
    clearTimeout(this.registrationTimer);
    this.registrationTimer = null;
  }
}

constructor(
    options: TransportOptions,
) {
    this.options = options;
}

getState(): TransportState {
    return this.state;
}

connect(): void {
    if (
    this.state === 'connecting' ||
    this.state === 'connected'
    ) {
    return;
    }

    this.setState('connecting');

    let socket: WebSocket;

    try {
    socket = new WebSocket(
        this.options.url,
    );

    this.socket = socket;

    socket.onopen = () => {
        if (this.socket !== socket) return;

        try {
            if (!this.options.peerId) {
            this.setState('connected');
            console.log('[Aloha] WebSocket connected:', this.options.url);
            return;
            }

            this.setState('registering');

            socket.send(
            JSON.stringify({
                type: 'register',
                payload: {
                peerId: this.options.peerId,
                },
            }),
            );

            this.registrationTimer = setTimeout(() => {
            if (
                this.socket !== socket ||
                this.state !== 'registering'
            ) {
                return;
            }

            this.handleError(
                new Error('Relay registration timed out.'),
            );

            this.closeSocket(socket);
            }, 10000);
        } catch (error) {
            this.handleError(
            error instanceof Error
                ? error
                : new Error('Failed to register WebSocket connection.'),
            );

            this.closeSocket(socket);
        }
    };

    socket.onmessage = (
        event: MessageEvent,
    ) => {
        if (
        this.socket !== socket
        ) {
        return;
        }

        this.handleMessage(
        event.data,
        );
    };

    socket.onerror = () => {
        if (
        this.socket !== socket
        ) {
        return;
        }

        this.handleError(
        new Error(
            `Aloha WebSocket connection failed: ${this.options.url}`,
        ),
        );
    };

    socket.onclose = (
        event: CloseEvent,
    ) => {
        if (
        this.socket !== socket
        ) {
        return;
        }

        this.socket = null;

        console.log(
        '[Aloha] WebSocket closed:',
        event.code,
        event.reason ||
            'No reason provided.',
        );

        this.setState(
        'disconnected',
        );
    };
    } catch (error) {
    this.socket = null;

    this.setState(
        'disconnected',
    );

    this.handleError(
        error instanceof Error
        ? error
        : new Error(
            'Failed to create WebSocket connection.',
            ),
    );
    }
}

disconnect(): void {
    const socket =
    this.socket;

    if (!socket) {
    this.setState(
        'disconnected',
    );

    return;
    }

    this.setState('closing');

    this.socket = null;

    try {
    socket.close();
    } catch (error) {
    this.handleError(
        error instanceof Error
        ? error
        : new Error(
            'Failed to close WebSocket connection.',
            ),
    );

    this.setState(
        'disconnected',
    );
    }
}

send(
    message: TransportMessage,
): void {
    if (
    !this.socket ||
    this.state !== 'connected'
    ) {
    throw new Error(
        'WebSocket is not connected.',
    );
    }

    const serialized =
    JSON.stringify(message);

    try {
    this.socket.send(
        serialized,
    );
    } catch (error) {
    this.handleError(
        error instanceof Error
        ? error
        : new Error(
            'Failed to send WebSocket message.',
            ),
    );

    throw error;
    }
}

private closeSocket(
    socket: WebSocket,
): void {
    if (
    this.socket !== socket
    ) {
    return;
    }

    this.socket = null;

    try {
    socket.close();
    } catch {
    // Ignore close errors.
    }

    this.setState(
    'disconnected',
    );
}

private handleMessage(
    data: unknown,
): void {
    if (
    typeof data !== 'string'
    ) {
    this.handleError(
        new Error(
        'Received an unsupported WebSocket message.',
        ),
    );

    return;
    }

    try {
    const parsed: unknown =
        JSON.parse(data);

    if (
        !isTransportMessage(
        parsed,
        )
    ) {
        throw new Error(
        'Received an invalid transport message.',
        );
    }
    if (parsed.type === 'registered') {
        const payload = parsed.payload as { peerId?: unknown };

        if (
            this.state !== 'registering' ||
            payload.peerId !== this.options.peerId
        ) {
            this.handleError(
            new Error('Received an unexpected relay registration acknowledgement.'),
            );

            if (this.socket) {
            this.closeSocket(this.socket);
            }

            return;
        }

        this.clearRegistrationTimer();
        this.setState('connected');

        console.log(
            '[Aloha] Relay registration confirmed:',
            payload.peerId,
        );

        return;
        }

        if (parsed.type === 'error' && this.state === 'registering') {
        const payload = parsed.payload as { message?: unknown };

        this.handleError(
            new Error(
            typeof payload.message === 'string'
                ? payload.message
                : 'Relay registration failed.',
            ),
        );

        if (this.socket) {
            this.closeSocket(this.socket);
        }

        return;
    }
    this.options.onMessage?.(
        parsed,
    );
    } catch (error) {
    this.handleError(
        error instanceof Error
        ? error
        : new Error(
            'Failed to parse WebSocket message.',
            ),
    );
    }
}

private handleError(
    error: Error,
): void {
    console.error(
    '[Aloha] WebSocket transport error:',
    error,
    );

    this.options.onError?.(
    error,
    );
}

private setState(
    state: TransportState,
): void {
    this.state = state;

    this.options.onStateChange?.(
    state,
    );
}
}

function isTransportMessage(
value: unknown,
): value is TransportMessage {
if (
    !value ||
    typeof value !== 'object'
) {
    return false;
}

const message =
    value as Partial<TransportMessage>;

return (
    typeof message.type ===
    'string' &&
    message.type.length > 0 &&
    'payload' in message
);
}
/**
 * Aloha Friend Request Transport
 *
 * Connects the friend-request domain layer to the WebSocket transport.
 *
 * Responsibilities:
 * - Send friend-request envelopes
 * - Send friend-request acceptance envelopes
 * - Receive friend-request envelopes
 * - Receive friend-request acceptance envelopes
 * - Validate incoming payloads
 * - Persist received requests locally
 *
 * Request creation and validation remain in friendRequestService.ts.
 * Networking remains in transport.ts.
 */

import type {
FriendRequest,
FriendRequestAccepted,
FriendRemoved,
} from '@/types/friends';

import {
addFriendRequest,
} from '@/storage/friends';

import {
createFriendRequestEnvelope,
isFriendRequestEnvelope,
createFriendRequestAcceptedEnvelope,
isFriendRequestAcceptedEnvelope,
createFriendRemovedEnvelope,
isFriendRemovedEnvelope,
type FriendRequestEnvelope,
type FriendRequestAcceptedEnvelope,
type FriendRemovedEnvelope,
} from '@/services/friendRequestService';

import {
AlohaTransport,
type TransportMessage,
type TransportOptions,
type TransportState,
} from '@/services/transport';

export type FriendRequestTransportOptions = {
url: string;
peerId: string;

onRequest?: (
    request: FriendRequest,
) => void | Promise<void>;

onRequestAccepted?: (
    acceptance: FriendRequestAccepted,
) => void | Promise<void>;

onFriendRemoved?: (
    removal: FriendRemoved,
) => void | Promise<void>;

onStateChange?: (
    state: TransportState,
) => void;

onError?: (
    error: Error,
) => void;
};

export class AlohaFriendRequestTransport {
private readonly transport: AlohaTransport;
private readonly peerId: string;

private readonly onRequest?:
    (
    request: FriendRequest,
    ) => void | Promise<void>;

private readonly onRequestAccepted?:
    (
    acceptance: FriendRequestAccepted,
    ) => void | Promise<void>;

private readonly onFriendRemoved?:
    (
        removal: FriendRemoved,
    ) => void | Promise<void>;

constructor(
    options: FriendRequestTransportOptions,
) {
    this.peerId = options.peerId;
    this.onRequest = options.onRequest;
    this.onRequestAccepted =
    options.onRequestAccepted;
    this.onFriendRemoved =
    options.onFriendRemoved;

    const transportOptions: TransportOptions = {
    url: options.url,
    peerId: options.peerId,

    onMessage: (message) => {
        void this.handleTransportMessage(
        message,
        );
    },

    onStateChange:
        options.onStateChange,

    onError:
        options.onError,
    };

    this.transport =
    new AlohaTransport(
        transportOptions,
    );
}

connect(): void {
    this.transport.connect();
}

disconnect(): void {
    this.transport.disconnect();
}

getState(): TransportState {
    return this.transport.getState();
}

sendFriendRequest(
    request: FriendRequest,
    recipientPeerId: string,
): void {
    if (
    request.peerId !== this.peerId
    ) {
    throw new Error(
        'Cannot send a friend request from another peer.',
    );
    }

    if (!recipientPeerId) {
    throw new Error(
        'Recipient peer ID is required.',
    );
    }

    if (
    recipientPeerId === this.peerId
    ) {
    throw new Error(
        'Cannot send a friend request to yourself.',
    );
    }

    if (!request.identityPublicKey) {
    throw new Error(
        'Friend request is missing the sender identity public key.',
    );
    }

    const envelope =
    createFriendRequestEnvelope(
        request,
        recipientPeerId,
    );

    this.transport.send({
    type: 'friend_request',
    payload: envelope,
    });
}

sendFriendRequestAccepted(
    acceptance: FriendRequestAccepted,
    recipientPeerId: string,
): void {
    if (
    acceptance.accepterPeerId !==
    this.peerId
    ) {
    throw new Error(
        'Cannot send a friend request acceptance from another peer.',
    );
    }

    if (!recipientPeerId) {
    throw new Error(
        'Recipient peer ID is required.',
    );
    }

    if (
    recipientPeerId === this.peerId
    ) {
    throw new Error(
        'Cannot accept a friend request to yourself.',
    );
    }

    if (
    !acceptance.accepterIdentityPublicKey
    ) {
    throw new Error(
        'Friend request acceptance is missing the accepter identity public key.',
    );
    }

    const envelope =
    createFriendRequestAcceptedEnvelope(
        acceptance,
        recipientPeerId,
    );

    this.transport.send({
    type: 'friend_request_accepted',
    payload: envelope,
    });
}

sendFriendRemoved(
removal: FriendRemoved,
recipientPeerId: string,
): void {
if (
    removal.peerId !==
    this.peerId
) {
    throw new Error(
    'Cannot send a friend removal from another peer.',
    );
}

if (!recipientPeerId) {
    throw new Error(
    'Recipient peer ID is required.',
    );
}

if (
    recipientPeerId === this.peerId
) {
    throw new Error(
    'Cannot remove yourself as a friend.',
    );
}

const envelope =
    createFriendRemovedEnvelope(
    removal,
    recipientPeerId,
    );

this.transport.send({
    type: 'friend_removed',
    payload: envelope,
});
}

private async handleTransportMessage(
  transportMessage: TransportMessage,
): Promise<void> {
  if (
    transportMessage.type ===
    'friend_request'
  ) {
    if (
      !isFriendRequestEnvelope(
        transportMessage.payload,
      )
    ) {
      return;
    }

    await this.handleFriendRequest(
      transportMessage.payload,
    );

    return;
  }

  if (
    transportMessage.type ===
    'friend_request_accepted'
  ) {
    if (
      !isFriendRequestAcceptedEnvelope(
        transportMessage.payload,
      )
    ) {
      return;
    }

    await this.handleFriendRequestAccepted(
      transportMessage.payload,
    );

    return;
  }

  if (
    transportMessage.type ===
    'friend_removed'
  ) {
    if (
      !isFriendRemovedEnvelope(
        transportMessage.payload,
      )
    ) {
      return;
    }

    await this.handleFriendRemoved(
      transportMessage.payload,
    );

    return;
  }
}

private async handleFriendRequest(
    envelope: FriendRequestEnvelope,
): Promise<void> {
    if (
    envelope.recipientPeerId !==
    this.peerId
    ) {
    return;
    }

    if (
    envelope.senderPeerId !==
    envelope.request.peerId
    ) {
    return;
    }

    if (
    envelope.senderPeerId ===
    this.peerId
    ) {
    return;
    }

    if (
    !envelope.request.identityPublicKey
    ) {
    return;
    }

    const incomingRequest: FriendRequest = {
    ...envelope.request,
    direction: 'incoming',
    };

    await addFriendRequest(
    incomingRequest,
    );

    await this.onRequest?.(
    incomingRequest,
    );
}

private async handleFriendRequestAccepted(
    envelope: FriendRequestAcceptedEnvelope,
): Promise<void> {
    if (
    envelope.recipientPeerId !==
    this.peerId
    ) {
    return;
    }

    if (
    envelope.senderPeerId !==
    envelope.acceptance.accepterPeerId
    ) {
    return;
    }

    if (
    envelope.senderPeerId ===
    this.peerId
    ) {
    return;
    }

    if (
    !envelope.acceptance.accepterIdentityPublicKey
    ) {
    return;
    }

    await this.onRequestAccepted?.(
    envelope.acceptance,
    );
}

private async handleFriendRemoved(
  envelope: FriendRemovedEnvelope,
): Promise<void> {
  if (
    envelope.recipientPeerId !==
    this.peerId
  ) {
    return;
  }

  if (
    envelope.senderPeerId !==
    envelope.removal.peerId
  ) {
    return;
  }

  if (
    envelope.senderPeerId ===
    this.peerId
  ) {
    return;
  }

  await this.onFriendRemoved?.(
    envelope.removal,
  );
}

}
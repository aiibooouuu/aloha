
/**
 * Aloha Friend Request Transport
 *
 * Handles legacy peerId relay delivery.
 * Cryptographic verification and persistence are handled
 * by friendRequestManager.ts.
 */

import type {
  FriendRequest,
  FriendRequestAccepted,
  FriendRemoved,
} from '@/types/friends';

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
  onRequest?: (request: FriendRequest) => void | Promise<void>;
  onRequestAccepted?: (
    acceptance: FriendRequestAccepted,
  ) => void | Promise<void>;
  onFriendRemoved?: (removal: FriendRemoved) => void | Promise<void>;
  onStateChange?: (state: TransportState) => void;
  onError?: (error: Error) => void;
};

export class AlohaFriendRequestTransport {
  private readonly transport: AlohaTransport;
  private readonly peerId: string;

  private readonly onRequest?: FriendRequestTransportOptions['onRequest'];
  private readonly onRequestAccepted?: FriendRequestTransportOptions['onRequestAccepted'];
  private readonly onFriendRemoved?: FriendRequestTransportOptions['onFriendRemoved'];

  constructor(options: FriendRequestTransportOptions) {
    this.peerId = options.peerId;
    this.onRequest = options.onRequest;
    this.onRequestAccepted = options.onRequestAccepted;
    this.onFriendRemoved = options.onFriendRemoved;

    const transportOptions: TransportOptions = {
      url: options.url,
      peerId: options.peerId,

      onMessage: (message) => {
        void this.handleTransportMessage(message);
      },

      onStateChange: options.onStateChange,
      onError: options.onError,
    };

    this.transport = new AlohaTransport(transportOptions);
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
    if (request.peerId !== this.peerId) {
      throw new Error('Cannot send a friend request from another peer.');
    }

    if (!recipientPeerId || recipientPeerId === this.peerId) {
      throw new Error('Invalid friend request recipient.');
    }

    if (!request.identityPublicKey || !request.signedRequestV3) {
      throw new Error('Friend request is missing its authenticated V3 identity.');
    }

    const signed = request.signedRequestV3.payload;

    if (
      signed.senderPeerId !== this.peerId ||
      signed.recipientPeerId !== recipientPeerId ||
      signed.requestId !== request.id ||
      signed.senderLegacyPublicKey !== request.identityPublicKey
    ) {
      throw new Error('Friend request does not match its signed identity.');
    }

    const envelope = createFriendRequestEnvelope(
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
    if (acceptance.accepterPeerId !== this.peerId) {
      throw new Error('Cannot send an acceptance from another peer.');
    }

    if (!recipientPeerId || recipientPeerId === this.peerId) {
      throw new Error('Invalid friend acceptance recipient.');
    }

    const signed = acceptance.signedAcceptanceV3;

    if (!signed) {
      throw new Error('Acceptance is missing its signed V3 payload.');
    }

    const payload = signed.payload;

    if (
      payload.accepterPeerId !== this.peerId ||
      payload.requesterPeerId !== recipientPeerId ||
      payload.requestId !== acceptance.requestId ||
      payload.accepterLegacyPublicKey !==
        acceptance.accepterIdentityPublicKey
    ) {
      throw new Error('Acceptance does not match its signed identity.');
    }

    const envelope = createFriendRequestAcceptedEnvelope(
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
    if (removal.peerId !== this.peerId) {
      throw new Error('Cannot send a friend removal from another peer.');
    }

    if (!recipientPeerId || recipientPeerId === this.peerId) {
      throw new Error('Invalid friend removal recipient.');
    }

    const envelope = createFriendRemovedEnvelope(
      removal,
      recipientPeerId,
    );

    this.transport.send({
      type: 'friend_removed',
      payload: envelope,
    });
  }

  private async handleTransportMessage(
    message: TransportMessage,
  ): Promise<void> {
    if (message.type === 'friend_request') {
      if (!isFriendRequestEnvelope(message.payload)) return;

      await this.handleFriendRequest(message.payload);
      return;
    }

    if (message.type === 'friend_request_accepted') {
      if (!isFriendRequestAcceptedEnvelope(message.payload)) return;

      await this.handleFriendRequestAccepted(message.payload);
      return;
    }

    if (message.type === 'friend_removed') {
      if (!isFriendRemovedEnvelope(message.payload)) return;

      await this.handleFriendRemoved(message.payload);
    }
  }

  private async handleFriendRequest(
    envelope: FriendRequestEnvelope,
  ): Promise<void> {
    if (
      envelope.recipientPeerId !== this.peerId ||
      envelope.senderPeerId !== envelope.request.peerId ||
      envelope.senderPeerId === this.peerId
    ) {
      return;
    }

    const request = envelope.request;
    const signed = request.signedRequestV3;

    // Structural checks only. The manager performs cryptographic verification.
    if (
      !signed ||
      request.direction !== 'outgoing' ||
      !request.identityPublicKey ||
      signed.payload.senderPeerId !== envelope.senderPeerId ||
      signed.payload.recipientPeerId !== this.peerId ||
      signed.payload.requestId !== request.id ||
      signed.payload.senderLegacyPublicKey !== request.identityPublicKey
    ) {
      return;
    }

    const incomingRequest: FriendRequest = {
      ...request,
      direction: 'incoming',
    };

    await this.onRequest?.(incomingRequest);
  }

  private async handleFriendRequestAccepted(
    envelope: FriendRequestAcceptedEnvelope,
  ): Promise<void> {
    if (
      envelope.recipientPeerId !== this.peerId ||
      envelope.senderPeerId !== envelope.acceptance.accepterPeerId ||
      envelope.senderPeerId === this.peerId
    ) {
      return;
    }

    const acceptance = envelope.acceptance;
    const signed = acceptance.signedAcceptanceV3;

    if (
      !signed ||
      !acceptance.accepterIdentityPublicKey ||
      signed.payload.accepterPeerId !== envelope.senderPeerId ||
      signed.payload.requesterPeerId !== this.peerId ||
      signed.payload.requestId !== acceptance.requestId ||
      signed.payload.accepterLegacyPublicKey !==
        acceptance.accepterIdentityPublicKey
    ) {
      return;
    }

    await this.onRequestAccepted?.(acceptance);
  }

  private async handleFriendRemoved(
    envelope: FriendRemovedEnvelope,
  ): Promise<void> {
    if (
      envelope.recipientPeerId !== this.peerId ||
      envelope.senderPeerId !== envelope.removal.peerId ||
      envelope.senderPeerId === this.peerId
    ) {
      return;
    }

    await this.onFriendRemoved?.(envelope.removal);
  }
}

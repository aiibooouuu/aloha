
/**
 * Aloha Network Configuration
 *
 * Local development configuration.
 *
 * IMPORTANT:
 * - Physical devices must use the computer's LAN IP.
 * - localhost only works from the computer itself.
 * - Keep HTTP API and WebSocket relay URLs separate.
 */

export const NETWORK_CONFIG = {
  apiUrl: 'http://192.168.31.192:3000',
  relayUrl: 'ws://192.168.31.192:8080',
} as const;

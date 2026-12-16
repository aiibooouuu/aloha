
/**
 * Aloha Network Configuration
 *
 * API can use the local development server.
 * Friend requests always use the deployed WebSocket relay,
 * so devices on different networks can communicate.
 */

const DEVELOPMENT = {
  apiUrl: 'http://192.168.31.192:3000',
} as const;

const PRODUCTION = {
  apiUrl: 'https://aloha-api-7ro5.onrender.com',
} as const;

const RELAY_URL = 'wss://aloha-relay.onrender.com';

export const NETWORK_CONFIG = {
  ...( __DEV__ ? DEVELOPMENT : PRODUCTION ),
  relayUrl: RELAY_URL,
};

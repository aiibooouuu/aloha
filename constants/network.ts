
/**
 * Aloha Network Configuration
 *
 * Automatically selects development or production endpoints.
 */

const DEVELOPMENT = {
  apiUrl: 'http://192.168.31.192:3000',
  relayUrl: 'ws://192.168.31.192:8080',
} as const;

const PRODUCTION = {
  apiUrl: 'https://aloha-api-7ro5.onrender.com',
  relayUrl: 'wss://aloha-relay.onrender.com',
} as const;

export const NETWORK_CONFIG = __DEV__
  ? DEVELOPMENT
  : PRODUCTION;

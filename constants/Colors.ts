import { theme } from './theme';

/**
 * Compatibility color map for the Expo Router starter components.
 *
 * `theme.ts` remains the source of truth.
 *
 * v1 is dark-only. The light values are retained so existing
 * useColorScheme-based components don't break when they are rendered,
 * and so light mode can be wired up later without changing this API.
 */
export default {
light: {
    text: theme.light.textPrimary,
    background: theme.light.bg,
    tint: theme.light.action,
    tabIconDefault: theme.light.borderMuted,
    tabIconSelected: theme.light.action,
},

dark: {
    text: theme.dark.textPrimary,
    background: theme.dark.bg,
    tint: theme.dark.action,
    tabIconDefault: theme.dark.borderMuted,
    tabIconSelected: theme.dark.action,
},
};
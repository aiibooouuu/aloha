
import React from 'react';
import {
Pressable,
StyleSheet,
Text,
View,
} from 'react-native';
import { Send, X } from 'lucide-react-native';

import { useNotifications } from '@/contexts/notification-context';
import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import { fonts } from '@/constants/theme';

export default function FloatingNotificationToast() {
const { activeNotification, dismissNotification } =
    useNotifications();
const { tokens } = useTheme();

const styles = React.useMemo(
    () => createStyles(tokens),
    [tokens],
);

if (!activeNotification) {
    return null;
}

const isSend = activeNotification.type === 'send';

return (
    <View
    pointerEvents="box-none"
    style={styles.container}
    >
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={activeNotification.message}
        accessibilityHint="Dismiss notification"
        onPress={dismissNotification}
        style={({ pressed }) => [
        styles.toast,
        pressed && styles.pressed,
        ]}
    >
        <View style={styles.iconContainer}>
        {isSend ? (
            <Send
            size={21}
            color={tokens.action}
            strokeWidth={2}
            />
        ) : (
            <View style={styles.notificationDot} />
        )}
        </View>

        <View style={styles.content}>
        <Text style={styles.eyebrow}>
            {isSend ? 'ALOHA · SEND' : 'ALOHA · NOTIFICATION'}
        </Text>

        <Text style={styles.title} numberOfLines={1}>
            {activeNotification.title}
        </Text>

        <Text style={styles.message} numberOfLines={2}>
            {activeNotification.message}
        </Text>
        </View>

        <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        hitSlop={10}
        onPress={dismissNotification}
        style={styles.closeButton}
        >
        <X
            size={16}
            color={tokens.borderMuted}
            strokeWidth={2}
        />
        </Pressable>
    </Pressable>
    </View>
);
}

function createStyles(t: ThemeTokens) {
return StyleSheet.create({
    container: {
    position: 'absolute',
    top: 58,
    left: 16,
    right: 16,
    zIndex: 9999,
    elevation: 20,
    },

    toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.surfaceRaised,
    borderColor: t.borderMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    paddingVertical: 15,
    paddingLeft: 14,
    paddingRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
    },

    iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.bgNav,
    borderWidth: 1,
    borderColor: t.borderMuted,
    marginRight: 12,
    },

    notificationDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: t.notify,
    },

    content: {
    flex: 1,
    minWidth: 0,
    },

    eyebrow: {
    color: t.action,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.1,
    marginBottom: 4,
    },

    title: {
    color: t.textPrimary,
    fontFamily: fonts.bold,
    fontSize: 15,
    marginBottom: 3,
    },

    message: {
    color: t.highlight,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    },

    closeButton: {
    width: 30,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
    borderRadius: 12,
    },

    pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
    },
});
}

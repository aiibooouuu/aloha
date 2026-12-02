/**
 * Aloha Friend Request Modal
 *
 * Confirmation UI shown after scanning another user's
 * Aloha friend invite.
 *
 * This component is UI-only. Friend persistence and transport
 * are handled by the Friends screen and storage layer.
 */

import React from 'react';
import {
Modal,
Pressable,
StyleSheet,
Text,
View,
} from 'react-native';
import { Check, UserPlus, X } from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import type { FriendInvite } from '@/types/friends';
import BlobatarAvatar from '@/components/BlobatarAvatar';

export type FriendRequestModalProps = {
visible: boolean;
invite: FriendInvite | null;
onClose: () => void;
onSendRequest: (invite: FriendInvite) => void;
};

export default function FriendRequestModal({
visible,
invite,
onClose,
onSendRequest,
}: FriendRequestModalProps) {
const { tokens } = useTheme();

const styles = React.useMemo(
    () => createStyles(tokens),
    [tokens],
);

if (!invite) {
    return null;
}


return (
    <Modal
    visible={visible}
    transparent
    animationType="fade"
    onRequestClose={onClose}
    >
    <View style={styles.overlay}>
        <View style={styles.card}>
        {/* Header */}
        <View style={styles.header}>
            <View>
            <Text style={styles.eyebrow}>
                NEW CONNECTION
            </Text>

            <Text style={styles.title}>
                Add friend
            </Text>
            </View>

            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close friend request"
            onPress={onClose}
            style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
            ]}
            >
            <X
                size={20}
                strokeWidth={2.2}
                color={tokens.highlight}
            />
            </Pressable>
        </View>

        {/* Friend Preview */}
        <View style={styles.profile}>
            <BlobatarAvatar
                name={invite.avatarSeed ?? invite.name}
                size={82}
            />

            <Text style={styles.name}>
            {invite.name}
            </Text>

            <Text style={styles.description}>
            You scanned an Aloha friend invite.
            </Text>
        </View>

        {/* Connection Information */}
        <View style={styles.infoCard}>
            <UserPlus
            size={18}
            strokeWidth={2}
            color={tokens.action}
            />

            <Text style={styles.infoText}>
            Send a friend request to connect privately.
            </Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel friend request"
            onPress={onClose}
            style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.pressed,
            ]}
            >
            <Text style={styles.cancelText}>
                Cancel
            </Text>
            </Pressable>

            <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Send friend request to ${invite.name}`}
            onPress={() => onSendRequest(invite)}
            style={({ pressed }) => [
                styles.sendButton,
                pressed && styles.sendButtonPressed,
            ]}
            >
            <Check
                size={17}
                strokeWidth={2.2}
                color={tokens.textPrimary}
            />

            <Text style={styles.sendText}>
                Send Request
            </Text>
            </Pressable>
        </View>
        </View>
    </View>
    </Modal>
);
}

function createStyles(tokens: ThemeTokens) {
return StyleSheet.create({
    overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    },

    card: {
    width: '100%',
    maxWidth: 420,
    padding: 20,
    borderRadius: 28,
    backgroundColor: tokens.bg,
    borderWidth: 1,
    borderColor: tokens.borderMuted,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: {
        width: 0,
        height: 8,
    },
    elevation: 10,
    },

    header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    eyebrow: {
    color: tokens.highlight,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    },

    title: {
    marginTop: 4,
    color: tokens.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    },

    closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: tokens.surfaceRaised,
    borderWidth: 1,
    borderColor: tokens.borderMuted,
    },

    pressed: {
    opacity: 0.7,
    },

    profile: {
    alignItems: 'center',
    marginTop: 24,
    },

    avatar: {
    width: 82,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 41,
    backgroundColor: tokens.bgNav,
    borderWidth: 1,
    borderColor: tokens.borderMuted,
    },

    avatarText: {
    color: tokens.textPrimary,
    fontSize: 28,
    fontWeight: '700',
    },

    name: {
    marginTop: 12,
    color: tokens.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    },

    description: {
    marginTop: 5,
    color: tokens.highlight,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    },

    infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
    padding: 14,
    borderRadius: 17,
    backgroundColor: tokens.surface,
    borderWidth: 1,
    borderColor: tokens.borderMuted,
    },

    infoText: {
    flex: 1,
    color: tokens.highlight,
    fontSize: 12,
    lineHeight: 18,
    },

    actions: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 18,
    },

    cancelButton: {
    minHeight: 48,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: tokens.surface,
    borderWidth: 1,
    borderColor: tokens.borderMuted,
    },

    cancelText: {
    color: tokens.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    },

    sendButton: {
    minHeight: 48,
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 16,
    backgroundColor: tokens.action,
    },

    sendButtonPressed: {
    opacity: 0.82,
    },

    sendText: {
    color: tokens.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    },
});
}
import React, { useCallback, useEffect, useState } from 'react';
import {
Modal,
Pressable,
SafeAreaView,
ScrollView,
StyleSheet,
Text,
View,
} from 'react-native';
import {
ChevronRight,
Copy,
QrCode,
ShieldCheck,
User,
X,
} from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import {
getDeviceIdentity,
initializeDeviceIdentity,
} from '@/storage/identity';
import {
createFriendInvite,
encodeFriendInvite,
} from '@/utils/friendInvite';
import MyQRCode from '@/components/MyQRCode';
import BlobatarAvatar from '@/components/BlobatarAvatar';

import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import { Alert } from 'react-native';

export type ProfileModalProps = {
visible: boolean;
onClose: () => void;
name: string;
userId: string;
avatarSeed?: string;
};
export default function ProfileModal({
visible,
onClose,
name,
avatarSeed,
}: ProfileModalProps) {
const { tokens } = useTheme();
const styles = React.useMemo(() => createStyles(tokens), [tokens]);

const [showQr, setShowQr] = useState(false);
const [invitePayload, setInvitePayload] = useState<string | null>(null);

useEffect(() => {
    if (!visible) {
    setShowQr(false);
    setInvitePayload(null);
    }
}, [visible]);

const handleShowQr = useCallback(async () => {
  if (invitePayload) {
    setShowQr((current) => !current);
    return;
  }

  try {
    const identity = await getDeviceIdentity();

    if (!identity) {
      throw new Error('Your legacy device identity is unavailable.');
    }

    // Read the existing V3 identity. Never generate or replace it here.
    const v3Identity = await getDeviceIdentityV3();

    if (!v3Identity) {
      throw new Error(
        'Your V3 identity is not initialized. Please complete device setup before sharing your QR code.',
      );
    }

    const invite = createFriendInvite({
      peerId: identity.peerId,
      name,
      avatarUri: null,
      avatarSeed: avatarSeed || name,
      identityPublicKey: identity.publicKey,

      deviceId: v3Identity.deviceId,
      x25519PublicKey: v3Identity.x25519PublicKey,
      ed25519PublicKey: v3Identity.ed25519PublicKey,
    });

    const encodedInvite = encodeFriendInvite(invite);

    setInvitePayload(encodedInvite);
    setShowQr(true);
  } catch (error) {
    Alert.alert(
      'Unable to create QR code',
      error instanceof Error ? error.message : 'Please try again.',
    );
  }
}, [invitePayload, name, avatarSeed]);
return (
    <Modal
    visible={visible}
    animationType="slide"
    transparent
    onRequestClose={onClose}
    >
    <SafeAreaView style={styles.overlay}>
        <View style={styles.container}>
        <View style={styles.header}>
            <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>PROFILE</Text>
            <Text style={styles.title}>Your profile</Text>
            </View>

            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close profile"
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

        <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
        >
            <View style={styles.profileCard}>
                <View style={styles.avatar}>
                <BlobatarAvatar
                    name={avatarSeed || name}
                    size={68}
                />
                </View>

            <Text style={styles.name}>{name}</Text>

            {/* <View style={styles.idRow}>
                <Text style={styles.idLabel}>ID</Text>
                <Text
                numberOfLines={1}
                ellipsizeMode="middle"
                style={styles.idValue}
                >
                {userId}
                </Text>

                <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy user ID"
                hitSlop={8}
                style={({ pressed }) => [
                    styles.copyButton,
                    pressed && styles.pressed,
                ]}
                >
                <Copy
                    size={15}
                    strokeWidth={2}
                    color={tokens.highlight}
                />
                </Pressable>
            </View> */}
            </View>

            <View style={styles.section}>
            <Text style={styles.sectionEyebrow}>CONNECTION</Text>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                showQr ? 'Hide my QR code' : 'Show my QR code'
                }
                onPress={handleShowQr}
                style={({ pressed }) => [
                styles.actionRow,
                pressed && styles.actionRowPressed,
                ]}
            >
                <View style={styles.actionIcon}>
                <QrCode
                    size={20}
                    strokeWidth={2}
                    color={tokens.action}
                />
                </View>

                <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>
                    {showQr ? 'Hide my QR' : 'Show my QR'}
                </Text>
                <Text style={styles.actionBody}>
                    Let someone scan your code to connect with you.
                </Text>
                </View>

                <ChevronRight
                size={20}
                strokeWidth={2}
                color={tokens.borderMuted}
                />
            </Pressable>

            {showQr && invitePayload && (
                <View style={styles.qrSection}>
                <MyQRCode
                    value={invitePayload}
                    size={190}
                />
                </View>
            )}
            </View>

            <View style={styles.privacyCard}>
            <ShieldCheck
                size={20}
                strokeWidth={1.9}
                color={tokens.highlight}
            />

            <View style={styles.privacyCopy}>
                <Text style={styles.privacyTitle}>
                Your identity stays private
                </Text>

                <Text style={styles.privacyBody}>
                Your QR code contains public pairing information only.
                </Text>
            </View>
            </View>
        </ScrollView>
        </View>
    </SafeAreaView>
    </Modal>
);
}

function createStyles(t: ThemeTokens) {
return StyleSheet.create({
    overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'flex-end',
    },

    container: {
    maxHeight: '92%',
    minHeight: '58%',
    backgroundColor: t.bg,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: t.borderMuted,
    overflow: 'hidden',
    },

    header: {
    minHeight: 76,
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: t.borderMuted,
    backgroundColor: t.surface,
    },

    headerCopy: {
    flex: 1,
    },

    eyebrow: {
    color: t.highlight,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    },

    title: {
    color: t.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    marginTop: 3,
    },

    closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surfaceRaised,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    pressed: {
    opacity: 0.7,
    },

    content: {
    padding: 20,
    paddingBottom: 36,
    },

    profileCard: {
    alignItems: 'center',
    padding: 22,
    borderRadius: 24,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.bgNav,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    name: {
    marginTop: 13,
    color: t.textPrimary,
    fontSize: 21,
    fontWeight: '700',
    },

    idRow: {
    width: '100%',
    minHeight: 44,
    marginTop: 13,
    paddingHorizontal: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: t.borderMuted,
    backgroundColor: t.surfaceRaised,
    flexDirection: 'row',
    alignItems: 'center',
    },

    idLabel: {
    color: t.highlight,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginRight: 9,
    },

    idValue: {
    flex: 1,
    color: t.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    },

    copyButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    },

    section: {
    marginTop: 22,
    },

    sectionEyebrow: {
    color: t.highlight,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 9,
    },

    actionRow: {
    minHeight: 76,
    paddingHorizontal: 13,
    borderRadius: 20,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    flexDirection: 'row',
    alignItems: 'center',
    },

    actionRowPressed: {
    backgroundColor: t.bgNav,
    },

    actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surfaceRaised,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    actionCopy: {
    flex: 1,
    marginLeft: 12,
    },

    actionTitle: {
    color: t.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    },

    actionBody: {
    color: t.highlight,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
    },

    qrSection: {
    marginTop: 12,
    padding: 18,
    borderRadius: 22,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    alignItems: 'center',
    },

    privacyCard: {
    marginTop: 18,
    padding: 15,
    borderRadius: 18,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    flexDirection: 'row',
    alignItems: 'center',
    },

    privacyCopy: {
    flex: 1,
    marginLeft: 10,
    },

    privacyTitle: {
    color: t.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    },

    privacyBody: {
    color: t.highlight,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
    },
});
}
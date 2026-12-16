import React, { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, ChevronRight, QrCode, X } from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import { fonts } from '@/constants/theme';
import QRScanner from '@/components/QRScanner';
import FriendRequestModal from '@/components/FriendRequestModal';
import ProfileModal from '@/components/ProfileModal';
import type { UserProfile } from '@/storage/profile';

import type { FriendsManagement } from '../hooks/useFriendsManagement';
type Props = {
  m: FriendsManagement;
  profile: UserProfile | null;
};

/** Add-friend sheet, QR scanner, friend-request confirmation and "my QR" modal. */
export default function CityFriendModals({ m, profile }: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => createStyles(tokens), [tokens]);

  return (
    <>
      <Modal visible={m.isAddFriendVisible} transparent animationType="slide" onRequestClose={m.closeAddFriend}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={m.closeAddFriend} accessibilityLabel="Close" />
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.pill} />
            <View style={styles.header}>
              <View>
                <Text style={styles.eyebrow}>CONNECTION</Text>
                <Text style={styles.title}>Add friend</Text>
              </View>
              <Pressable onPress={m.closeAddFriend} accessibilityLabel="Close add friend" style={styles.close}>
                <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.body}>
              Connect privately by scanning an Aloha QR code or showing yours.
            </Text>

            <Pressable onPress={m.openScanner} accessibilityLabel="Scan QR code" style={styles.option}>
              <View style={styles.optionIcon}>
                <Camera size={21} strokeWidth={2.2} color={tokens.action} />
              </View>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>Scan QR Code</Text>
                <Text style={styles.optionBody}>Scan a friend's Aloha code to start connecting.</Text>
              </View>
              <ChevronRight size={20} strokeWidth={2.2} color={tokens.borderMuted} />
            </Pressable>

            <Pressable onPress={() => void m.showMyQr()} accessibilityLabel="Show my QR code" style={styles.option}>
              <View style={styles.optionIcon}>
                <QrCode size={21} strokeWidth={2.2} color={tokens.action} />
              </View>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>Show My QR</Text>
                <Text style={styles.optionBody}>Let someone scan your Aloha code to connect with you.</Text>
              </View>
              <ChevronRight size={20} strokeWidth={2.2} color={tokens.borderMuted} />
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>

      <Modal visible={m.isScannerVisible} animationType="slide" onRequestClose={m.closeScanner}>
        <QRScanner onInviteScanned={m.handleInviteScanned} onClose={m.closeScanner} />
      </Modal>

      <FriendRequestModal
        visible={m.scannedInvite !== null}
        invite={m.scannedInvite}
        onClose={m.closeFriendRequest}
        onSendRequest={m.handleSendFriendRequest}
      />

      <ProfileModal
        visible={m.isProfileVisible}
        name={profile?.name ?? 'You'}
        userId={m.profileUserId}
        avatarSeed={profile?.avatarSeed ?? profile?.name ?? 'Aloha'}
        onClose={m.closeProfile}
      />
    </>
  );
}

function createStyles(t: ThemeTokens) {
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.58)', justifyContent: 'flex-end' },
    sheet: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 16,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },
    pill: { width: 42, height: 5, borderRadius: 3, backgroundColor: t.borderMuted, alignSelf: 'center', marginBottom: 14 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    eyebrow: { color: t.highlight, fontSize: 10, fontFamily: fonts.bold, letterSpacing: 1.4 },
    title: { color: t.textPrimary, fontSize: 24, fontFamily: fonts.bold, marginTop: 2 },
    close: {
      width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
      backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderMuted,
    },
    body: { color: t.highlight, fontSize: 12, lineHeight: 18, fontFamily: fonts.medium, marginTop: 10, marginBottom: 12 },
    option: {
      minHeight: 76, paddingHorizontal: 14, marginTop: 10, borderRadius: 20, backgroundColor: t.surface,
      borderWidth: 1, borderColor: t.borderMuted, flexDirection: 'row', alignItems: 'center',
    },
    optionIcon: {
      width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, borderColor: t.borderMuted,
    },
    optionCopy: { flex: 1, marginLeft: 12 },
    optionTitle: { color: t.textPrimary, fontSize: 14.5, fontFamily: fonts.bold },
    optionBody: { color: t.highlight, fontSize: 11.5, lineHeight: 16, fontFamily: fonts.medium, marginTop: 2 },
  });
}
/**
 * Aloha Friends Screen
 *
 * Friends list and friend-request flow (interim screen; becomes the City tab).
 * Networking and encryption remain outside this screen.
 */

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Camera,
  Check,
  ChevronRight,
  Hand,
  Plus,
  QrCode,
  ShieldCheck,
  UserRoundX,
  Users,
  X,
} from 'lucide-react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import { fonts } from '@/constants/theme';
import QRScanner from '@/components/QRScanner';
import FriendRequestModal from '@/components/FriendRequestModal';
import ProfileModal from '@/components/ProfileModal';
import { adjustColor } from '@/components/ClaySurface';

import type {
  Friend,
  FriendInvite,
  FriendRequest,
  PresenceStatus,
} from '@/types/friends';

import {
  getFriendsState,
  removeFriendRequest,
} from '@/storage/friends';
import {
  getDeviceIdentity,
  initializeDeviceIdentity,
} from '@/storage/identity';

import {
  acceptFriendRequest,
  initializeFriendRequestManager,
  sendFriendRequest,
  removeFriendConnection,
} from '@/services/friendRequestManager';

import BlobatarAvatar from '@/components/BlobatarAvatar';
import { getUserProfile, type UserProfile } from '@/storage/profile';

const STATUS_LABEL: Record<PresenceStatus, string> = {
  online: 'Online',
  away: 'Away',
  offline: 'Offline',
};

/* -------------------------------------------------------------------------- */
/*  Subtle Pixelated Background Texture (Matches Home Screen)                 */
/* -------------------------------------------------------------------------- */

const PX = 3;
const BG_TILE = 16 * PX;

function buildPixelPath(rows: string[], ox: number, oy: number) {
  let d = '';
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      if (row[x] === '#') {
        let run = 1;
        while (x + run < row.length && row[x + run] === '#') run++;
        d += `M${ox + x * PX} ${oy + y * PX}h${run * PX}v${PX}h-${run * PX}Z`;
        x += run;
      } else {
        x++;
      }
    }
  }
  return d;
}

const PIXEL_RING = [
  '.###.',
  '#...#',
  '#...#',
  '#...#',
  '.###.',
];

const PIXEL_PLUS = [
  '.#.',
  '###',
  '.#.',
];

const BG_RINGS_D =
  buildPixelPath(PIXEL_RING, 1 * PX, 1 * PX) +
  buildPixelPath(PIXEL_RING, 9 * PX, 9 * PX);

const BG_DOTS_D =
  buildPixelPath(PIXEL_PLUS, 10 * PX, 2 * PX) +
  buildPixelPath(PIXEL_PLUS, 2 * PX, 10 * PX);

function FriendsPixelBackdrop({ surfaceColor }: { surfaceColor: string }) {
  const ringTone = adjustColor(surfaceColor, 8);
  const dotTone = adjustColor(surfaceColor, 4);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="friendsPixelPattern"
            width={BG_TILE}
            height={BG_TILE}
            patternUnits="userSpaceOnUse"
          >
            <Path d={BG_RINGS_D} fill={ringTone} opacity={0.25} />
            <Path d={BG_DOTS_D} fill={dotTone} opacity={0.2} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#friendsPixelPattern)" />
      </Svg>
    </View>
  );
}

// Formats raw `peer_031833ce7df...` strings so they don't overflow the row
function formatFriendDisplayName(rawName: string): string {
  if (/^peer_[a-f0-9]{12,}/i.test(rawName)) {
    const shortHash = rawName.replace(/^peer_/i, '').slice(0, 6);
    return `Peer · ${shortHash}`;
  }
  return rawName;
}

export default function FriendsScreen() {
  const { tokens } = useTheme();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);

  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [isAddFriendVisible, setIsAddFriendVisible] = useState(false);
  const [isScannerVisible, setIsScannerVisible] = useState(false);
  const [scannedInvite, setScannedInvite] = useState<FriendInvite | null>(null);
  const [isProfileVisible, setIsProfileVisible] = useState(false);
  const [profileUserId, setProfileUserId] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      const savedProfile = await getUserProfile();
      if (!cancelled) {
        setProfile(savedProfile);
      }
    };

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      const state = await getFriendsState();

      if (!mounted) {
        return;
      }

      setFriends(state.friends);
      setRequests(state.requests);

      try {
        await initializeDeviceIdentity();

        if (!mounted) {
          return;
        }

        await initializeFriendRequestManager(
          (request) => {
            if (!mounted) {
              return;
            }

            setRequests((currentRequests) => {
              const alreadyExists = currentRequests.some(
                (existingRequest) => existingRequest.id === request.id,
              );

              if (alreadyExists) {
                return currentRequests;
              }

              return [...currentRequests, request];
            });
          },

          async (acceptance) => {
            if (!mounted) {
              return;
            }

            try {
              const state = await getFriendsState();
              setFriends(state.friends);
              setRequests((currentRequests) =>
                currentRequests.filter(
                  (request) => request.id !== acceptance.requestId,
                ),
              );
            } catch (error) {
              console.error(
                '[Aloha] Failed to update friends after acceptance:',
                error,
              );
            }
          },

          async (removal) => {
            if (!mounted) {
              return;
            }

            try {
              const state = await getFriendsState();
              setFriends(state.friends);
            } catch (error) {
              console.error(
                '[Aloha] Failed to update friends after removal:',
                error,
              );
            }
          },
        );
      } catch (error) {
        console.error(
          '[Aloha] Failed to initialize friend networking:',
          error,
        );
      }
    };

    void initialize();

    return () => {
      mounted = false;
    };
  }, []);

  const handleAddFriend = () => {
    setIsAddFriendVisible(true);
  };

  const closeAddFriend = () => {
    setIsAddFriendVisible(false);
  };

  const handleShowMyQr = async () => {
    closeAddFriend();

    const identity = await getDeviceIdentity();

    if (identity) {
      setProfileUserId(identity.peerId);
    } else {
      setProfileUserId('Not initialized');
    }

    setIsProfileVisible(true);
  };

  const handleInviteScanned = async (invite: FriendInvite) => {
    const identity = await getDeviceIdentity();

    if (identity?.peerId === invite.peerId) {
      Alert.alert(
        'That is your QR code',
        'Scan a friend’s Aloha QR code to send a friend request.',
      );

      return;
    }

    setIsScannerVisible(false);
    setIsAddFriendVisible(false);
    setScannedInvite(invite);
  };

  const closeFriendRequest = () => {
    setScannedInvite(null);
  };

  const handleSendFriendRequest = async (invite: FriendInvite) => {
    try {
      const existingFriend = friends.find(
        (friend) => friend.peerId === invite.peerId,
      );

      if (existingFriend) {
        Alert.alert(
          'Already connected',
          `${invite.name} is already in your friends list.`,
        );

        setScannedInvite(null);
        return;
      }

      const existingRequest = requests.find(
        (request) => request.peerId === invite.peerId,
      );

      if (existingRequest) {
        Alert.alert(
          'Request already sent',
          `You already have a pending request for ${invite.name}.`,
        );

        setScannedInvite(null);
        return;
      }

      const request = await sendFriendRequest(invite);

      setRequests((currentRequests) => [...currentRequests, request]);
      setScannedInvite(null);

      Alert.alert(
        'Friend request sent',
        `Your friend request to ${invite.name} has been sent.`,
      );
    } catch (error) {
      console.error('[Aloha] Failed to send friend request:', error);

      Alert.alert(
        'Request failed',
        error instanceof Error
          ? error.message
          : 'Unable to send the friend request.',
      );
    }
  };

  const handleRemoveFriend = (friend: Friend) => {
    const displayName = formatFriendDisplayName(friend.name);
    Alert.alert(
      'Remove friend?',
      `Remove ${displayName} from your circle?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await removeFriendConnection(friend);

                setFriends((currentFriends) =>
                  currentFriends.filter(
                    (currentFriend) => currentFriend.id !== friend.id,
                  ),
                );
              } catch (error) {
                console.error('[Aloha] Failed to remove friend:', error);

                Alert.alert(
                  'Could not remove friend',
                  error instanceof Error
                    ? error.message
                    : 'Unable to remove this friend right now.',
                );
              }
            })();
          },
        },
      ],
    );
  };

  const handleCancelRequest = async (requestId: string) => {
    await removeFriendRequest(requestId);

    setRequests((currentRequests) =>
      currentRequests.filter((request) => request.id !== requestId),
    );
  };

  const handleAcceptRequest = async (request: FriendRequest) => {
    try {
      const friend = await acceptFriendRequest(request);

      await removeFriendRequest(request.id);

      setFriends((currentFriends) => {
        const alreadyExists = currentFriends.some(
          (currentFriend) => currentFriend.peerId === friend.peerId,
        );

        if (alreadyExists) {
          return currentFriends;
        }

        return [...currentFriends, friend];
      });

      setRequests((currentRequests) =>
        currentRequests.filter(
          (currentRequest) => currentRequest.id !== request.id,
        ),
      );
    } catch (error) {
      console.error('[Aloha] Failed to accept friend request:', error);

      Alert.alert(
        'Could not add friend',
        error instanceof Error
          ? error.message
          : 'Unable to add this friend right now.',
      );
    }
  };

  const handleDeclineRequest = async (requestId: string) => {
    try {
      await removeFriendRequest(requestId);

      setRequests((currentRequests) =>
        currentRequests.filter((request) => request.id !== requestId),
      );
    } catch (error) {
      console.error('[Aloha] Failed to decline friend request:', error);
    }
  };

  const onlineCount = friends.filter((f) => f.status === 'online').length;

  return (
    <SafeAreaView style={styles.safeArea}>
      <FriendsPixelBackdrop surfaceColor={tokens.surface} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ---------------- 1. HEADER ---------------- */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>PEOPLE</Text>
            <Text style={styles.title}>Friends</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add friend"
            onPress={handleAddFriend}
            style={({ pressed }) => [
              styles.addButton,
              pressed && styles.clayPressed,
            ]}
          >
            <Plus size={22} strokeWidth={2.5} color={tokens.textPrimary} />
          </Pressable>
        </View>

        {/* ---------------- 2. YOUR CIRCLE INTRO BANNER ---------------- */}
        <View style={styles.introCard}>
          <View style={styles.introIcon}>
            <Users size={21} strokeWidth={2.2} color={tokens.action} />
          </View>

          <View style={styles.introCopy}>
            <View style={styles.introTitleRow}>
              <Text style={styles.introTitle}>Your circle</Text>
              {friends.length > 0 && (
                <View style={styles.onlinePill}>
                  <View
                    style={[
                      styles.onlinePillDot,
                      {
                        backgroundColor:
                          onlineCount > 0 ? '#38C976' : tokens.borderMuted,
                      },
                    ]}
                  />
                  <Text style={styles.onlinePillText}>
                    {onlineCount} online
                  </Text>
                </View>
              )}
            </View>

            <Text style={styles.introBody}>
              A quiet place to see who's around and stay connected.
            </Text>
          </View>
        </View>

        {/* ---------------- 3. SECTION HEADER ---------------- */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionEyebrow}>YOUR CIRCLE</Text>

          <View style={styles.countPill}>
            <Text style={styles.friendCount}>{friends.length}</Text>
          </View>
        </View>

        {/* ---------------- 4. FRIENDS LIST (SINGLE HORIZONTAL ROW PER FRIEND) ---------------- */}
        {friends.length > 0 ? (
          <View style={styles.friendList}>
            {friends.map((friend) => {
              const displayName = formatFriendDisplayName(friend.name);

              return (
                <View key={friend.id} style={styles.friendRowCard}>
                  {/* Left & Middle Tappable Area: Avatar + Name + Status */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${displayName}`}
                    // TODO: open friend card (mood, action, send sheet)
                    style={({ pressed }) => [
                      styles.friendMainHit,
                      pressed && styles.friendRowPressed,
                    ]}
                  >
                    <View style={styles.avatar}>
                      <BlobatarAvatar
                        name={friend.avatarSeed ?? friend.name}
                        size={42}
                      />
                      <PresenceDot status={friend.status} tokens={tokens} />
                    </View>

                    <View style={styles.friendCopy}>
                      <View style={styles.friendNameRow}>
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={styles.friendName}
                        >
                          {displayName}
                        </Text>

                      </View>

                      <View style={styles.statusRow}>
                        <Text
                          style={[
                            styles.statusText,
                            friend.status === 'online' && styles.statusOnline,
                          ]}
                        >
                          {STATUS_LABEL[friend.status]}
                        </Text>

                        <Text style={styles.statusSeparator}>·</Text>

                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={styles.activity}
                        >
                          {friend.activity}
                        </Text>
                      </View>
                    </View>
                  </Pressable>

                  {/* Right Inline Action Buttons: Poke + Remove */}
                  <View style={styles.inlineActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Send to ${displayName}`}
                      hitSlop={4}
                      onPress={() => {
                        // TODO: replace with the send sheet (wave, cheer, flowers)
                        Alert.alert(
                          'Coming soon',
                          'Sending waves, cheers and flowers is on its way.',
                        );
                      }}
                      style={({ pressed }) => [
                        styles.iconActionBtn,
                        pressed && styles.clayPressed,
                      ]}
                    >
                      <Hand size={16} strokeWidth={2.2} color={tokens.action} />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${displayName}`}
                      hitSlop={4}
                      onPress={() => {
                        handleRemoveFriend(friend);
                      }}
                      style={({ pressed }) => [
                        styles.iconActionBtn,
                        pressed && styles.clayPressed,
                      ]}
                    >
                      <UserRoundX
                        size={16}
                        strokeWidth={2.2}
                        color={tokens.highlight}
                      />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyFriendsCard}>
            <View style={styles.emptyFriendsIcon}>
              <Users size={22} strokeWidth={2.2} color={tokens.action} />
            </View>

            <Text style={styles.emptyFriendsTitle}>Your circle is empty</Text>

            <Text style={styles.emptyFriendsBody}>
              Tap the + button in the top right corner to invite a friend.
            </Text>
          </View>
        )}

        {/* ---------------- 5. FRIEND REQUESTS ---------------- */}
        {requests.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionEyebrow}>FRIEND REQUESTS</Text>
              <View style={styles.countPill}>
                <Text style={styles.friendCount}>{requests.length}</Text>
              </View>
            </View>

            <View style={styles.friendList}>
              {requests.map((request) => {
                const isIncoming = request.direction === 'incoming';
                const reqDisplayName = formatFriendDisplayName(request.name);

                return (
                  <View key={request.id} style={styles.friendRowCard}>
                    <View style={styles.requestInfoRow}>
                      <View style={styles.avatar}>
                        <BlobatarAvatar
                          name={request.avatarSeed ?? request.name}
                          size={42}
                        />
                      </View>

                      <View style={styles.friendCopy}>
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={styles.friendName}
                        >
                          {reqDisplayName}
                        </Text>

                        <Text numberOfLines={1} style={styles.requestStatus}>
                          {isIncoming
                            ? 'Wants to connect with you'
                            : 'Friend request sent'}
                        </Text>
                      </View>
                    </View>

                    {isIncoming ? (
                      <View style={styles.inlineActions}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Accept friend request from ${reqDisplayName}`}
                          onPress={() => {
                            void handleAcceptRequest(request);
                          }}
                          style={({ pressed }) => [
                            styles.iconActionBtn,
                            styles.acceptActionBtn,
                            pressed && styles.clayPressed,
                          ]}
                        >
                          <Check
                            size={16}
                            strokeWidth={2.6}
                            color={tokens.textPrimary}
                          />
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Decline friend request from ${reqDisplayName}`}
                          onPress={() => {
                            void handleDeclineRequest(request.id);
                          }}
                          style={({ pressed }) => [
                            styles.iconActionBtn,
                            pressed && styles.clayPressed,
                          ]}
                        >
                          <UserRoundX
                            size={16}
                            strokeWidth={2.2}
                            color={tokens.highlight}
                          />
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Cancel friend request to ${reqDisplayName}`}
                        onPress={() => {
                          void handleCancelRequest(request.id);
                        }}
                        style={({ pressed }) => [
                          styles.cancelRequestButton,
                          pressed && styles.clayPressed,
                        ]}
                      >
                        <Text style={styles.cancelRequestText}>Cancel</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* ---------------- 6. PRIVACY FOOTER ---------------- */}
        <View style={styles.privacyNote}>
          <ShieldCheck size={18} strokeWidth={2} color={tokens.borderMuted} />

          <View style={styles.privacyCopy}>
            <Text style={styles.privacyTitle}>Your presence is yours</Text>
            <Text style={styles.privacyBody}>
              Visibility can be controlled anytime in Settings.
            </Text>
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* ---------------- ADD FRIEND MODAL SHEET ---------------- */}
      <Modal
        visible={isAddFriendVisible}
        transparent
        animationType="slide"
        onRequestClose={closeAddFriend}
      >
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.addFriendSheet}>
            <View style={styles.pullTabPill} />

            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalEyebrow}>CONNECTION</Text>
                <Text style={styles.modalTitle}>Add friend</Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close add friend"
                onPress={closeAddFriend}
                style={({ pressed }) => [
                  styles.modalCloseButton,
                  pressed && styles.clayPressed,
                ]}
              >
                <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.modalBody}>
              Connect privately by scanning an Aloha QR code or showing yours.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan QR code"
              onPress={() => {
                closeAddFriend();
                setIsScannerVisible(true);
              }}
              style={({ pressed }) => [
                styles.addFriendOption,
                pressed && styles.clayPressed,
              ]}
            >
              <View style={styles.addFriendOptionIcon}>
                <Camera size={21} strokeWidth={2.2} color={tokens.action} />
              </View>

              <View style={styles.addFriendOptionCopy}>
                <Text style={styles.addFriendOptionTitle}>Scan QR Code</Text>
                <Text style={styles.addFriendOptionBody}>
                  Scan a friend's Aloha code to start connecting.
                </Text>
              </View>

              <ChevronRight
                size={20}
                strokeWidth={2.2}
                color={tokens.borderMuted}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show my QR code"
              onPress={() => {
                void handleShowMyQr();
              }}
              style={({ pressed }) => [
                styles.addFriendOption,
                pressed && styles.clayPressed,
              ]}
            >
              <View style={styles.addFriendOptionIcon}>
                <QrCode size={21} strokeWidth={2.2} color={tokens.action} />
              </View>

              <View style={styles.addFriendOptionCopy}>
                <Text style={styles.addFriendOptionTitle}>Show My QR</Text>
                <Text style={styles.addFriendOptionBody}>
                  Let someone scan your Aloha code to connect with you.
                </Text>
              </View>

              <ChevronRight
                size={20}
                strokeWidth={2.2}
                color={tokens.borderMuted}
              />
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={isScannerVisible}
        animationType="slide"
        onRequestClose={() => setIsScannerVisible(false)}
      >
        <QRScanner
          onInviteScanned={handleInviteScanned}
          onClose={() => setIsScannerVisible(false)}
        />
      </Modal>

      <FriendRequestModal
        visible={scannedInvite !== null}
        invite={scannedInvite}
        onClose={closeFriendRequest}
        onSendRequest={handleSendFriendRequest}
      />

      <ProfileModal
        visible={isProfileVisible}
        name={profile?.name ?? 'You'}
        userId={profileUserId}
        avatarSeed={profile?.avatarSeed ?? profile?.name ?? 'Aloha'}
        onClose={() => setIsProfileVisible(false)}
      />

    </SafeAreaView>
  );
}

type PresenceDotProps = {
  status: PresenceStatus;
  tokens: ThemeTokens;
};

function PresenceDot({ status, tokens }: PresenceDotProps) {
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);

  return (
    <View
      style={[
        styles.presenceRing,
        status === 'online' && styles.presenceRingOnline,
      ]}
    >
      <View
        style={[
          styles.presenceDot,
          status === 'online' && styles.presenceDotOnline,
          status === 'away' && styles.presenceDotAway,
          status === 'offline' && styles.presenceDotOffline,
        ]}
      />
    </View>
  );
}

function createStyles(t: ThemeTokens) {
  /* Harmonized subtle clay borders matching the finalized Home screen */
  const surfaceTopRim = adjustColor(t.surface, 8);
  const surfaceBottomLip = adjustColor(t.surface, -8);
  const surfaceWell = adjustColor(t.surface, -5);
  const actionTopRim = adjustColor(t.action, 10);
  const actionBottomLip = adjustColor(t.action, -12);

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: t.bg,
    },

    content: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 120,
    },

    clayPressed: {
      transform: [{ translateY: 1.5 }],
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    eyebrow: {
      color: t.highlight,
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1.6,
    },

    title: {
      color: t.textPrimary,
      fontSize: 28,
      fontFamily: fonts.bold,
      marginTop: 2,
    },

    addButton: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: actionBottomLip,
    },

    /* Intro Banner Card */
    introCard: {
      marginTop: 18,
      padding: 16,
      borderRadius: 22,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
      flexDirection: 'row',
      alignItems: 'center',
    },

    introIcon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    introCopy: {
      flex: 1,
      marginLeft: 14,
    },

    introTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },

    introTitle: {
      color: t.textPrimary,
      fontSize: 17,
      fontFamily: fonts.bold,
    },

    onlinePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    onlinePillDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },

    onlinePillText: {
      color: t.textPrimary,
      fontSize: 10.5,
      fontFamily: fonts.semibold,
    },

    introBody: {
      color: t.highlight,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: fonts.medium,
      marginTop: 4,
    },

    /* Section Headers */
    sectionHeader: {
      marginTop: 24,
      marginBottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    sectionEyebrow: {
      color: t.highlight,
      fontSize: 10.5,
      fontFamily: fonts.bold,
      letterSpacing: 1.4,
    },

    countPill: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2,
      borderBottomColor: surfaceBottomLip,
    },

    friendCount: {
      color: t.textPrimary,
      fontSize: 11.5,
      fontFamily: fonts.bold,
    },

    /* Friend List & Single Horizontal Row Card */
    friendList: {
      gap: 10,
    },

    friendRowCard: {
      minHeight: 74,
      paddingLeft: 12,
      paddingRight: 10,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    friendMainHit: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 4,
      paddingRight: 8,
      borderRadius: 14,
      overflow: 'hidden',
    },

    friendRowPressed: {
      opacity: 0.78,
    },

    requestInfoRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingRight: 8,
      overflow: 'hidden',
    },

    avatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      position: 'relative',
      flexShrink: 0,
    },

    presenceRing: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 15,
      height: 15,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
    },

    presenceRingOnline: {
      borderWidth: 2,
      borderColor: t.action,
      backgroundColor: t.surface,
    },

    presenceDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },

    presenceDotOnline: {
      backgroundColor: '#38C976',
    },

    presenceDotAway: {
      backgroundColor: '#D69A3A',
    },

    presenceDotOffline: {
      backgroundColor: '#77727A',
    },

    friendCopy: {
      flex: 1,
      marginLeft: 12,
      justifyContent: 'center',
      overflow: 'hidden',
    },

    friendNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },

    friendName: {
      flexShrink: 1,
      color: t.textPrimary,
      fontSize: 15,
      fontFamily: fonts.bold,
    },

    unreadBadge: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.action,
      flexShrink: 0,
    },

    unreadBadgeText: {
      color: t.textPrimary,
      fontSize: 10,
      fontFamily: fonts.bold,
    },

    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 3,
    },

    statusText: {
      color: t.borderMuted,
      fontSize: 11.5,
      fontFamily: fonts.semibold,
      flexShrink: 0,
    },

    statusOnline: {
      color: '#38C976',
    },

    statusSeparator: {
      color: t.borderMuted,
      fontSize: 11,
      marginHorizontal: 5,
    },

    activity: {
      flex: 1,
      color: t.borderMuted,
      fontSize: 11.5,
      fontFamily: fonts.medium,
    },

    /* Inline Right Action Buttons (Poke & Remove) */
    inlineActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginLeft: 4,
      flexShrink: 0,
    },

    iconActionBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    acceptActionBtn: {
      backgroundColor: t.action,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      borderBottomColor: actionBottomLip,
    },

    /* Empty State */
    emptyFriendsCard: {
      minHeight: 148,
      paddingHorizontal: 24,
      paddingVertical: 24,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
    },

    emptyFriendsIcon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      marginBottom: 10,
    },

    emptyFriendsTitle: {
      color: t.textPrimary,
      fontSize: 15,
      fontFamily: fonts.bold,
      textAlign: 'center',
    },

    emptyFriendsBody: {
      color: t.highlight,
      fontSize: 11.5,
      lineHeight: 17,
      fontFamily: fonts.medium,
      textAlign: 'center',
      marginTop: 4,
      maxWidth: 260,
    },

    /* Friend Requests */
    requestStatus: {
      color: t.highlight,
      fontSize: 11.5,
      fontFamily: fonts.medium,
      marginTop: 3,
    },

    cancelRequestButton: {
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
      marginLeft: 6,
    },

    cancelRequestText: {
      color: t.highlight,
      fontSize: 11.5,
      fontFamily: fonts.bold,
    },

    /* Privacy Footer */
    privacyNote: {
      marginTop: 18,
      paddingHorizontal: 6,
      flexDirection: 'row',
      alignItems: 'center',
    },

    privacyCopy: {
      flex: 1,
      marginLeft: 10,
    },

    privacyTitle: {
      color: t.highlight,
      fontSize: 11.5,
      fontFamily: fonts.bold,
    },

    privacyBody: {
      color: t.borderMuted,
      fontSize: 10.5,
      fontFamily: fonts.medium,
      marginTop: 1,
    },

    /* Add Friend Bottom Sheet */
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.58)',
      justifyContent: 'flex-end',
    },

    addFriendSheet: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 32,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      backgroundColor: t.bg,
      borderTopWidth: 1.5,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
    },

    pullTabPill: {
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.borderMuted,
      alignSelf: 'center',
      marginBottom: 14,
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    modalEyebrow: {
      color: t.highlight,
      fontSize: 10,
      fontFamily: fonts.bold,
      letterSpacing: 1.4,
    },

    modalTitle: {
      color: t.textPrimary,
      fontSize: 24,
      fontFamily: fonts.bold,
      marginTop: 2,
    },

    modalCloseButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    modalBody: {
      color: t.highlight,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: fonts.medium,
      marginTop: 10,
      marginBottom: 12,
    },

    addFriendOption: {
      minHeight: 76,
      paddingHorizontal: 14,
      marginTop: 10,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
      flexDirection: 'row',
      alignItems: 'center',
    },

    addFriendOptionIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    addFriendOptionCopy: {
      flex: 1,
      marginLeft: 12,
    },

    addFriendOptionTitle: {
      color: t.textPrimary,
      fontSize: 14.5,
      fontFamily: fonts.bold,
    },

    addFriendOptionBody: {
      color: t.highlight,
      fontSize: 11.5,
      lineHeight: 16,
      fontFamily: fonts.medium,
      marginTop: 2,
    },

    bottomSpacer: {
      height: 24,
    },
  });
}
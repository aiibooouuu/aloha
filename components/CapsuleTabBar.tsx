import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  BookOpen,
  CalendarDays,
  House,
  Map,
  Plus,
  Settings,
  Users,
} from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import { type ThemeTokens, fonts } from '@/constants/theme';
import { useNotifications } from '@/contexts/notification-context';
import { getUnreadSendCount } from '@/storage/inbox';
import { useRouter } from 'expo-router';
import { getUserProfile, type UserProfile } from '@/storage/profile';
import CityFriendModals from '@/components/city/controls/CityFriendModals';
import { useFriendsManagementContext } from '@/contexts/friends-management-context';

const TAB_ITEMS = [
  { route: 'index', label: 'Home', icon: House },
  { route: 'friends', label: 'City', icon: Map },
  { route: 'plan', label: 'Calendar', icon: CalendarDays },
  { route: 'settings', label: 'Settings', icon: Settings },
] as const;

const ADD_MENU_ITEMS = [
  {
    id: 'add-friend',
    label: 'Add a friend',
    subtitle: 'Invite someone to your circle',
    icon: Users,
  },
  {
    id: 'add-diary-entry',
    label: 'New diary entry',
    subtitle: 'Jot down a quick thought',
    icon: BookOpen,
  },
] as const;

const MENU_ROW_HEIGHT = 68;
const MENU_PANEL_HEIGHT =
  8 +
  MENU_ROW_HEIGHT +
  1 +
  MENU_ROW_HEIGHT +
  8;

const SPRING_CONFIG = {
  damping: 18,
  stiffness: 210,
  mass: 0.65,
};

export default function CapsuleTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { tokens } = useTheme();
  const router = useRouter();
  const { unreadSendVersion } = useNotifications();
  const management = useFriendsManagementContext();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [totalUnreadSends, setTotalUnreadSends] = useState(0);

  const styles = React.useMemo(
    () => createStyles(tokens),
    [tokens],
  );

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const openProgress = useSharedValue(0);

  useEffect(() => {
    openProgress.value = isMenuOpen
      ? withSpring(1, SPRING_CONFIG)
      : withTiming(0, {
          duration: 160,
        });
  }, [isMenuOpen, openProgress]);

  useEffect(() => {
    let cancelled = false;

    getUserProfile()
      .then((value) => {
        if (!cancelled) setProfile(value);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadUnreadSends = async () => {
      const count = await getUnreadSendCount();
      if (!cancelled) {
        setTotalUnreadSends(count);
      }
    };

    void loadUnreadSends();

    return () => {
      cancelled = true;
    };
  }, [unreadSendVersion]);

  const plusIconStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${openProgress.value * 45}deg`,
      },
    ],
  }));

  const panelStyle = useAnimatedStyle(() => ({
    height: openProgress.value * MENU_PANEL_HEIGHT,
    opacity: openProgress.value,
    transform: [
      {
        translateY: (1 - openProgress.value) * 16,
      },
    ],
  }));

  const toggleMenu = () => setIsMenuOpen((current) => !current);
  const closeMenu = () => setIsMenuOpen(false);

  const handleMenuItemPress = (
    id: (typeof ADD_MENU_ITEMS)[number]['id'],
  ) => {
    closeMenu();

    if (id === 'add-diary-entry') {
      router.push('/diary');
      return;
    }

    if (id === 'add-friend') {
      management.openAddFriend();
    }
  };

  const friendsBadge =
    totalUnreadSends > 9
      ? '9+'
      : totalUnreadSends > 0
      ? String(totalUnreadSends)
      : null;

  return (
    <View pointerEvents="box-none" style={styles.wrapper}>
      <View style={styles.navigationRow}>
        {/* Clean solid theme capsule — removes Android BlurView grey overlay */}
        <View style={styles.capsule}>
          {TAB_ITEMS.map((item) => {
            const routeIndex = state.routes.findIndex(
              (route) => route.name === item.route,
            );

            if (routeIndex === -1) {
              return null;
            }

            const route = state.routes[routeIndex];
            const focused = state.index === routeIndex;
            const { options } = descriptors[route.key];

            const handlePress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const handleLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            const isFriends = item.route === 'friends';

            return (
              <Pressable
                key={item.route}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
                onPress={handlePress}
                onLongPress={handleLongPress}
                style={({ pressed }) => [
                  styles.item,
                  focused && styles.itemActive,
                  pressed && styles.itemPressed,
                ]}
              >
                <View style={styles.iconContainer}>
                  <item.icon
                    size={20}
                    strokeWidth={focused ? 2.4 : 1.8}
                    color={tokens.textPrimary}
                    style={{ opacity: focused ? 1 : 0.65 }}
                  />

                  {isFriends && friendsBadge !== null && (
                    <View style={styles.notificationBadge}>
                      <Text style={styles.notificationBadgeText}>
                        {friendsBadge}
                      </Text>
                    </View>
                  )}
                </View>

                <Text
                  numberOfLines={1}
                  style={[styles.label, focused && styles.labelActive]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Clean floating Add button */}
        <View style={styles.addButtonContainer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isMenuOpen ? 'Close add menu' : 'Add'}
            accessibilityHint="Add a friend or a diary entry"
            accessibilityState={{ expanded: isMenuOpen }}
            onPress={toggleMenu}
            style={({ pressed }) => [
              styles.addButton,
              pressed && styles.addButtonPressed,
            ]}
          >
            <Animated.View style={plusIconStyle}>
              <Plus size={26} strokeWidth={2.4} color={tokens.textPrimary} />
            </Animated.View>
          </Pressable>
        </View>
      </View>

      {/* Popover menu */}
      <Modal
        visible={isMenuOpen}
        transparent
        animationType="none"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.menuAnchor}
          >
            <View style={styles.menuPanelOuter}>
              <Animated.View style={[styles.menuPanel, panelStyle]}>
                {ADD_MENU_ITEMS.map((menuItem, index) => (
                  <React.Fragment key={menuItem.id}>
                    {index > 0 && <View style={styles.menuDivider} />}

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={menuItem.label}
                      onPress={() => handleMenuItemPress(menuItem.id)}
                      style={({ pressed }) => [
                        styles.menuOption,
                        pressed && styles.menuOptionPressed,
                      ]}
                    >
                      <View style={styles.menuOptionIcon}>
                        <menuItem.icon
                          size={18}
                          strokeWidth={2.2}
                          color={tokens.textPrimary}
                        />
                      </View>

                      <View style={styles.menuOptionCopy}>
                        <Text style={styles.menuOptionLabel}>
                          {menuItem.label}
                        </Text>
                        <Text style={styles.menuOptionSubtitle}>
                          {menuItem.subtitle}
                        </Text>
                      </View>
                    </Pressable>
                  </React.Fragment>
                ))}
              </Animated.View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <CityFriendModals m={management} profile={profile} />
    </View>
  );
}

function createStyles(t: ThemeTokens) {
  return StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 16,
      right: 16,
      bottom: 20,
    },

    navigationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    capsule: {
      flex: 1,
      height: 70,
      borderRadius: 35,
      overflow: 'hidden',
      backgroundColor: t.surface,
      borderWidth: 1.5,
      borderColor: t.borderMuted,
      borderTopColor: t.highlight,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingHorizontal: 6,

      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 10,
    },

    item: {
      flex: 1,
      minWidth: 58,
      height: 54,
      borderRadius: 27,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },

    itemActive: {
      backgroundColor: t.surfaceRaised,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    itemPressed: {
      opacity: 0.72,
    },

    iconContainer: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },

    notificationBadge: {
      position: 'absolute',
      top: -7,
      right: -10,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 4,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.highlight,
      borderWidth: 1.5,
      borderColor: t.bg,
    },

    notificationBadgeText: {
      color: t.textPrimary,
      fontSize: 8,
      fontFamily: fonts.bold,
      lineHeight: 10,
    },

    label: {
      color: t.textPrimary,
      opacity: 0.65,
      fontSize: 10,
      fontFamily: fonts.semibold,
      marginTop: 2,
    },

    labelActive: {
      color: t.textPrimary,
      opacity: 1,
      fontFamily: fonts.bold,
    },

    addButtonContainer: {
      width: 66,
      height: 66,
      borderRadius: 33,
      overflow: 'hidden',
      backgroundColor: t.surface,
      borderWidth: 1.5,
      borderColor: t.borderMuted,
      borderTopColor: t.highlight,

      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 10,
    },

    addButton: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
    },

    addButtonPressed: {
      backgroundColor: t.surfaceRaised,
    },

    menuBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.35)',
    },

    menuAnchor: {
      position: 'absolute',
      left: 16,
      right: 16,
      bottom: 20 + 70 + 12,
    },

    menuPanelOuter: {
      width: '100%',
      borderRadius: 28,
      overflow: 'hidden',
      backgroundColor: t.surface,
      borderWidth: 1.5,
      borderColor: t.borderMuted,
      borderTopColor: t.highlight,

      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 10 },
      elevation: 14,
    },

    menuPanel: {
      width: '100%',
      paddingHorizontal: 6,
    },

    menuDivider: {
      height: 1,
      marginHorizontal: 12,
      backgroundColor: t.borderMuted,
      opacity: 0.4,
    },

    menuOption: {
      height: 68,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      borderRadius: 20,
    },

    menuOptionPressed: {
      backgroundColor: t.surfaceRaised,
    },

    menuOptionIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceRaised,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    menuOptionCopy: {
      flex: 1,
    },

    menuOptionLabel: {
      color: t.textPrimary,
      fontSize: 15,
      fontFamily: fonts.bold,
    },

    menuOptionSubtitle: {
      color: t.highlight,
      fontSize: 12,
      fontFamily: fonts.medium,
      marginTop: 2,
    },
  });
}

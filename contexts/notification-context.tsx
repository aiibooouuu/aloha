import React, {
createContext,
useCallback,
useContext,
useEffect,
useMemo,
useRef,
useState,
} from 'react';

import {
getDeviceIdentity,
initializeDeviceIdentity,
} from '@/storage/identity';

import {
initializeFriendRequestManager,
} from '@/services/friendRequestManager';

export type NotificationType =
| 'send'
| 'friend-request'
| 'friend-request-accepted';

export type FloatingNotification = {
id: string;
type: NotificationType;
title: string;
message: string;
friendPeerId?: string;
createdAt: string;
};

type NotificationContextValue = {
  friendsUnreadCount: number;
  unreadSendVersion: number;
  activeNotification: FloatingNotification | null;

  showNotification: (
    notification: Omit<
      FloatingNotification,
      'id' | 'createdAt'
    >,
  ) => void;

  incrementFriendsUnread: () => void;
  decrementFriendsUnread: () => void;
  markFriendsNotificationsRead: () => void;
  refreshUnreadSends: () => void;
  dismissNotification: () => void;
};

const NotificationContext =
createContext<NotificationContextValue | null>(null);

const NOTIFICATION_DURATION = 4000;

export function NotificationProvider({
children,
}: {
children: React.ReactNode;
}) {
const [
    friendsUnreadCount,
    setFriendsUnreadCount,
] = useState(0);

const [
    unreadSendVersion,
    setUnreadSendVersion,
] = useState(0);

const [
    activeNotification,
    setActiveNotification,
] = useState<FloatingNotification | null>(null);

const notificationTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);

const dismissNotification = useCallback(() => {
    setActiveNotification(null);

    if (notificationTimerRef.current) {
    clearTimeout(notificationTimerRef.current);
    notificationTimerRef.current = null;
    }
}, []);

const showNotification = useCallback(
    (
    notification: Omit<
        FloatingNotification,
        'id' | 'createdAt'
    >,
    ) => {
    const id =
        `notification_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;

    const nextNotification: FloatingNotification = {
        ...notification,
        id,
        createdAt: new Date().toISOString(),
    };

    setActiveNotification(nextNotification);

    if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
    }

    notificationTimerRef.current = setTimeout(() => {
        setActiveNotification(null);
        notificationTimerRef.current = null;
    }, NOTIFICATION_DURATION);
    },
    [],
);

const incrementFriendsUnread = useCallback(() => {
    setFriendsUnreadCount(
    (currentCount) => currentCount + 1,
    );
}, []);

const decrementFriendsUnread = useCallback(() => {
    setFriendsUnreadCount(
    (currentCount) =>
        Math.max(0, currentCount - 1),
    );
}, []);

const markFriendsNotificationsRead =
    useCallback(() => {
    setFriendsUnreadCount(0);
    }, []);

const refreshUnreadSends = useCallback(() => {
    setUnreadSendVersion(
        (currentVersion) => currentVersion + 1,
    );
}, []);

useEffect(() => {
    let cancelled = false;
    const initializeFriendReceiver =
    async () => {
        try {
        const identity =
            await getDeviceIdentity();

        const localIdentity =
            identity ??
            (await initializeDeviceIdentity());

        if (cancelled) {
            return;
        }

        /*
        * TODO: subscribe to incoming sends (wave, cheer, flowers)
        * here once sendService exists. On receive: store in the
        * inbox, call refreshUnreadSends(), and showNotification()
        * with type 'send'.
        */

        /*
        * Friend-request transport is also owned
        * by the application lifecycle.
        *
        * The manager persists incoming requests
        * before invoking this callback.
        */
        await initializeFriendRequestManager(
            async (request) => {
            if (cancelled) {
                return;
            }

            incrementFriendsUnread();

            showNotification({
                type: 'friend-request',
                title: 'New friend request',
                message: `${request.name} wants to connect with you.`,
                friendPeerId: request.peerId,
            });

            console.log(
                '[Aloha] Global friend request notification:',
                request.id,
            );
            },

            async (acceptance) => {
            if (cancelled) {
                return;
            }

            incrementFriendsUnread();

            showNotification({
                type: 'friend-request-accepted',
                title: 'Friend request accepted',
                message:
                'Your friend request was accepted.',
                friendPeerId:
                acceptance.accepterPeerId,
            });

            console.log(
                '[Aloha] Global friend acceptance notification:',
                acceptance.requestId,
            );
            },

            async (removal) => {
            if (cancelled) {
                return;
            }

            incrementFriendsUnread();

            showNotification({
                type: 'friend-request',
                title: 'Friend removed',
                message:
                'A friend connection was removed.',
                friendPeerId:
                removal.peerId,
            });

            console.log(
                '[Aloha] Global friend removal notification:',
                removal.peerId,
            );
            },
        );

        console.log(
            '[Aloha] Friend receiver ready:',
            localIdentity.peerId,
        );
        } catch (error) {
        console.error(
            '[Aloha] Failed to initialize friend receiver:',
            error,
        );
        }
    };

    void initializeFriendReceiver();

    return () => {
    cancelled = true;
    };
}, [
    incrementFriendsUnread,
    showNotification,
]);

useEffect(() => {
    return () => {
    if (notificationTimerRef.current) {
        clearTimeout(
        notificationTimerRef.current,
        );

        notificationTimerRef.current = null;
    }
    };
}, []);

const value = useMemo(
  () => ({
    friendsUnreadCount,
    unreadSendVersion,
    activeNotification,
    showNotification,
    incrementFriendsUnread,
    decrementFriendsUnread,
    markFriendsNotificationsRead,
    refreshUnreadSends,
    dismissNotification,
  }),
  [
    friendsUnreadCount,
    unreadSendVersion,
    activeNotification,
    showNotification,
    incrementFriendsUnread,
    decrementFriendsUnread,
    markFriendsNotificationsRead,
    refreshUnreadSends,
    dismissNotification,
  ],
);

return (
    <NotificationContext.Provider
    value={value}
    >
    {children}
    </NotificationContext.Provider>
);
}

export function useNotifications() {
const context =
    useContext(NotificationContext);

if (!context) {
    throw new Error(
    'useNotifications must be used inside NotificationProvider.',
    );
}

return context;
}
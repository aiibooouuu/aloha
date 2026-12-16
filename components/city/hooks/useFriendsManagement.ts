/**
 * Friend management for the City screen.
 * Ported from components/legacy/FriendsManagementScreen.tsx: same services,
 * same storage, same flows (initialise networking, scan/send/accept/decline/cancel/remove).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';

import type { Friend, FriendInvite, FriendRequest } from '@/types/friends';
import { getFriendsState, removeFriendRequest } from '@/storage/friends';
import { getDeviceIdentity, initializeDeviceIdentity } from '@/storage/identity';
import {
acceptFriendRequest,
initializeFriendRequestManager,
removeFriendConnection,
sendFriendRequest,
} from '@/services/friendRequestManager';

// Formats raw `peer_031833ce7df...` strings so they don't overflow rows.
export function formatFriendDisplayName(rawName: string): string {
if (/^peer_[a-f0-9]{12,}/i.test(rawName)) {
    return `Peer · ${rawName.replace(/^peer_/i, '').slice(0, 6)}`;
}
return rawName;
}

export function useFriendsManagement() {
const [friends, setFriends] = useState<Friend[]>([]);
const [requests, setRequests] = useState<FriendRequest[]>([]);
const [isAddFriendVisible, setIsAddFriendVisible] = useState(false);
const [isScannerVisible, setIsScannerVisible] = useState(false);
const [scannedInvite, setScannedInvite] = useState<FriendInvite | null>(null);
const [isProfileVisible, setIsProfileVisible] = useState(false);
const [profileUserId, setProfileUserId] = useState('');

const reload = useCallback(async () => {
    const state = await getFriendsState();
    setFriends(state.friends);
    setRequests(state.requests);
}, []);

// Refresh whenever the City tab gains focus.
useFocusEffect(
    useCallback(() => {
    void reload().catch(() => undefined);
    }, [reload]),
);

// Start friend networking (previously done inside the legacy Friends screen).
useEffect(() => {
    let mounted = true;

    const initialize = async () => {
    try {
        await reload();
        if (!mounted) return;

        await initializeDeviceIdentity();
        if (!mounted) return;

        await initializeFriendRequestManager(
        (request) => {
            if (!mounted) return;
            setRequests((current) =>
            current.some((r) => r.id === request.id) ? current : [...current, request],
            );
        },
        async (acceptance) => {
            if (!mounted) return;
            try {
            const state = await getFriendsState();
            setFriends(state.friends);
            setRequests((current) => current.filter((r) => r.id !== acceptance.requestId));
            } catch (error) {
            console.error('[Aloha] Failed to update friends after acceptance:', error);
            }
        },
        async () => {
            if (!mounted) return;
            try {
            const state = await getFriendsState();
            setFriends(state.friends);
            } catch (error) {
            console.error('[Aloha] Failed to update friends after removal:', error);
            }
        },
        );
    } catch (error) {
        console.error('[Aloha] Failed to initialize friend networking:', error);
    }
    };

    void initialize();
    return () => {
    mounted = false;
    };
}, [reload]);

const openAddFriend = useCallback(() => setIsAddFriendVisible(true), []);
const closeAddFriend = useCallback(() => setIsAddFriendVisible(false), []);
const openScanner = useCallback(() => {
    setIsAddFriendVisible(false);
    setIsScannerVisible(true);
}, []);
const closeScanner = useCallback(() => setIsScannerVisible(false), []);
const closeFriendRequest = useCallback(() => setScannedInvite(null), []);
const closeProfile = useCallback(() => setIsProfileVisible(false), []);

const showMyQr = useCallback(async () => {
    setIsAddFriendVisible(false);
    const identity = await getDeviceIdentity();
    setProfileUserId(identity ? identity.peerId : 'Not initialized');
    setIsProfileVisible(true);
}, []);

const handleInviteScanned = useCallback(async (invite: FriendInvite) => {
    const identity = await getDeviceIdentity();
    if (identity?.peerId === invite.peerId) {
    Alert.alert('That is your QR code', 'Scan a friend’s Aloha QR code to send a friend request.');
    return;
    }
    setIsScannerVisible(false);
    setIsAddFriendVisible(false);
    setScannedInvite(invite);
}, []);

const handleSendFriendRequest = useCallback(
    async (invite: FriendInvite) => {
    try {
        if (friends.some((f) => f.peerId === invite.peerId)) {
        Alert.alert('Already connected', `${invite.name} is already in your friends list.`);
        setScannedInvite(null);
        return;
        }
        if (requests.some((r) => r.peerId === invite.peerId)) {
        Alert.alert('Request already sent', `You already have a pending request for ${invite.name}.`);
        setScannedInvite(null);
        return;
        }

        const request = await sendFriendRequest(invite);
        setRequests((current) => [...current, request]);
        setScannedInvite(null);
        Alert.alert('Friend request sent', `Your friend request to ${invite.name} has been sent.`);
    } catch (error) {
        console.error('[Aloha] Failed to send friend request:', error);
        Alert.alert(
        'Request failed',
        error instanceof Error ? error.message : 'Unable to send the friend request.',
        );
    }
    },
    [friends, requests],
);

const handleRemoveFriend = useCallback((friend: Friend) => {
    Alert.alert('Remove friend?', `Remove ${formatFriendDisplayName(friend.name)} from your circle?`, [
    { text: 'Cancel', style: 'cancel' },
    {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
        void (async () => {
            try {
            await removeFriendConnection(friend);
            setFriends((current) => current.filter((f) => f.id !== friend.id));
            } catch (error) {
            console.error('[Aloha] Failed to remove friend:', error);
            Alert.alert(
                'Could not remove friend',
                error instanceof Error ? error.message : 'Unable to remove this friend right now.',
            );
            }
        })();
        },
    },
    ]);
}, []);

const handleCancelRequest = useCallback(async (requestId: string) => {
    await removeFriendRequest(requestId);
    setRequests((current) => current.filter((r) => r.id !== requestId));
}, []);

const handleAcceptRequest = useCallback(async (request: FriendRequest) => {
    try {
    const friend = await acceptFriendRequest(request);
    await removeFriendRequest(request.id);
    setFriends((current) =>
        current.some((f) => f.peerId === friend.peerId) ? current : [...current, friend],
    );
    setRequests((current) => current.filter((r) => r.id !== request.id));
    } catch (error) {
    console.error('[Aloha] Failed to accept friend request:', error);
    Alert.alert(
        'Could not add friend',
        error instanceof Error ? error.message : 'Unable to add this friend right now.',
    );
    }
}, []);

const handleDeclineRequest = useCallback(async (requestId: string) => {
    try {
    await removeFriendRequest(requestId);
    setRequests((current) => current.filter((r) => r.id !== requestId));
    } catch (error) {
    console.error('[Aloha] Failed to decline friend request:', error);
    }
}, []);

return {
    friends,
    requests,
    isAddFriendVisible,
    isScannerVisible,
    scannedInvite,
    isProfileVisible,
    profileUserId,
    openAddFriend,
    closeAddFriend,
    openScanner,
    closeScanner,
    closeFriendRequest,
    closeProfile,
    showMyQr,
    handleInviteScanned,
    handleSendFriendRequest,
    handleRemoveFriend,
    handleCancelRequest,
    handleAcceptRequest,
    handleDeclineRequest,
};
}

export type FriendsManagement = ReturnType<typeof useFriendsManagement>;
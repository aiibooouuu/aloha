
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getUserProfile } from '@/storage/profile';
import { initializeDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';

import OnboardingFlow from './OnboardingFlow';
import { C } from './shared';

import { recordDailyLogin } from '@/storage/loginStreak';

type Phase = 'loading' | 'onboarding' | 'ready' | 'error';

export default function OnboardingGate({
children,
}: {
children: React.ReactNode;
}) {
const [phase, setPhase] = useState<Phase>('loading');
const [error, setError] = useState('');

const prepareApp = useCallback(async () => {
    setPhase('loading');
    setError('');

    try {
    const profile = await getUserProfile();

    if (!profile) {
        setPhase('onboarding');
        return;
    }

    // Reuse an existing valid V3 identity or create one if absent.
    // Invalid existing identities are never silently replaced.
    await initializeDeviceIdentityV3();
    await recordDailyLogin();

    setPhase('ready');
    } catch (err) {
    setError(
        err instanceof Error
        ? err.message
        : 'Could not initialize your device identity.',
    );
    setPhase('error');
    }
}, []);

useEffect(() => {
    let mounted = true;

    const initialize = async () => {
    try {
        const profile = await getUserProfile();

        if (!mounted) return;

        if (!profile) {
        setPhase('onboarding');
        return;
        }

    await initializeDeviceIdentityV3();
    await recordDailyLogin();

    if (mounted) {
    setPhase('ready');
    }
    } catch (err) {
        if (!mounted) return;

        setError(
        err instanceof Error
            ? err.message
            : 'Could not initialize your device identity.',
        );
        setPhase('error');
    }
    };

    void initialize();

    return () => {
    mounted = false;
    };
}, []);

const handleOnboardingComplete = () => {
    void prepareApp();
};

if (phase === 'loading') {
    return <View style={{ flex: 1, backgroundColor: C.hero }} />;
}

if (phase === 'onboarding') {
    return <OnboardingFlow onFinish={handleOnboardingComplete} />;
}

if (phase === 'error') {
    return (
    <View
        style={{
        flex: 1,
        backgroundColor: C.hero,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 28,
        }}
    >
        <Text
        style={{
            color: C.text,
            fontSize: 22,
            fontWeight: '700',
            textAlign: 'center',
            marginBottom: 12,
        }}
        >
        Couldn't prepare your device
        </Text>

        <Text
        style={{
            color: C.text,
            fontSize: 14,
            textAlign: 'center',
            lineHeight: 21,
            marginBottom: 24,
        }}
        >
        {error}
        </Text>

        <Pressable
        onPress={() => void prepareApp()}
        style={{
            backgroundColor: C.text,
            paddingHorizontal: 28,
            paddingVertical: 14,
            borderRadius: 24,
        }}
        >
        <Text
            style={{
            color: C.hero,
            fontWeight: '700',
            fontSize: 15,
            }}
        >
            Retry
        </Text>
        </Pressable>
    </View>
    );
}

return <>{children}</>;
}

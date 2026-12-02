import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
Animated,
Pressable,
StatusBar,
StyleSheet,
Text,
useWindowDimensions,
View,
} from 'react-native';
import { BookOpen, CalendarDays, Check, House, User, Users } from 'lucide-react-native';
import { fonts } from '@/constants/theme';
import { markTourCompleted } from '@/storage/onboarding';
import { BLACK, C, mix, useReduceMotion } from './shared';
import { Clay, HeroBackground, Logo, logoHeight } from './Clay';
import CharacterGroup, { STAGE_RATIO } from './CharacterGroup';

type FeatureTourProps = {
nickname?: string;
onFinish: () => void;
};

type Step = {
title: string;
body: string;
Icon: React.ComponentType<{ size?: number; color?: string }>;
};

// Only features that exist today. Settings is left out until it is finished;
// native screen-time and sleep are deferred and never mentioned.
function buildSteps(nickname?: string): Step[] {
const name = nickname?.trim();
return [
    {
    title: 'Welcome',
    body: name ? `Hey, ${name}! I’ll show you around.` : 'Hey there! I’ll show you around.',
    Icon: Check,
    },
    {
    title: 'Daily check-in',
    body: 'Tick off small routines here. Your daily score is a quick snapshot of how today went.',
    Icon: House,
    },
    {
    title: 'Calendar',
    body: 'Every day adds to your story. Pick a date to revisit its progress.',
    Icon: CalendarDays,
    },
    {
    title: 'Diary',
    body: 'Save a thought, a win, or just how you felt.',
    Icon: BookOpen,
    },
    {
    title: 'Friends',
    body: 'Keep your circle close with your friends list and one-to-one chats.',
    Icon: Users,
    },
    {
    title: 'Your Blobatar',
    body: 'That little companion is yours. Your nickname shapes how it looks.',
    Icon: User,
    },
    {
    title: 'All set',
    body: name
        ? `That’s the tour, ${name}. Take it one day at a time.`
        : 'That’s the tour. Take it one day at a time.',
    Icon: Check,
    },
];
}

export default function FeatureTour({ nickname, onFinish }: FeatureTourProps) {
const { width, height } = useWindowDimensions();
const reduceMotion = useReduceMotion();
const steps = useMemo(() => buildSteps(nickname), [nickname]);
const [index, setIndex] = useState(0);
const [finishing, setFinishing] = useState(false);

const fade = useRef(new Animated.Value(1)).current;
const lift = useRef(new Animated.Value(0)).current;
const pop = useRef(new Animated.Value(1)).current;

const step = steps[index];
const isFirst = index === 0;
const isLast = index === steps.length - 1;

// You are the guide, so you are always the one in the center.
const group = [nickname?.trim() || 'aloha', 'mochi', 'ziggy', 'koko', 'bean'];
// Top bar + card + actions + padding, plus the logo that now sits above the stage.
const avail = height - 52 - 44 - 150 - 96 - 40 - logoHeight(width);
const size = Math.max(96, Math.min(avail / STAGE_RATIO, width * 0.46, 200));

// Brief caption transition, and a small reaction from the guide on each step.
useEffect(() => {
    if (reduceMotion) {
    fade.setValue(1);
    lift.setValue(0);
    pop.setValue(1);
    return;
    }
    fade.setValue(0);
    lift.setValue(10);
    pop.setValue(0.95);
    Animated.parallel([
    Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
    Animated.timing(lift, { toValue: 0, duration: 180, useNativeDriver: true }),
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }),
    ]).start();
}, [index, reduceMotion, fade, lift, pop]);

// Skip and finish both persist completion, then enter the app.
// If saving fails, the user still gets in.
const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
    await markTourCompleted();
    } catch {
    // Ignore: never block entry to the app.
    }
    onFinish();
};

return (
    <View style={styles.screen}>
    <StatusBar barStyle="light-content" />
    <HeroBackground width={width} height={height} />

    <View style={styles.content}>
        <View style={styles.topBar}>
        <Text style={styles.progress} accessibilityLabel={`Step ${index + 1} of ${steps.length}`}>
            {index + 1} of {steps.length}
        </Text>
        {!isLast && (
            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip tour"
            hitSlop={8}
            onPress={finish}
            style={styles.skip}
            >
            <Text style={styles.skipText}>Skip tour</Text>
            </Pressable>
        )}
        </View>

        {/* The logo stays on every screen */}
        <Logo width={width} style={styles.logo} />

        <View style={styles.stage}>
        <CharacterGroup names={group} size={size} width={width - 48} centerScale={pop} />
        </View>

        <Animated.View
        accessibilityLiveRegion="polite"
        style={[styles.card, { opacity: fade, transform: [{ translateY: lift }] }]}
        >
        <View style={styles.cardHeader}>
            <View style={styles.cardIcon}>
            <step.Icon size={18} color={C.text} />
            </View>
            <Text style={styles.cardTitle}>{step.title}</Text>
        </View>
        <Text style={styles.cardBody}>{step.body}</Text>
        </Animated.View>

        <View style={styles.actions}>
        {!isFirst ? (
            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => setIndex((i) => Math.max(0, i - 1))}
            >
            {({ pressed }) => (
                <Clay
                color={pressed ? C.well : C.raised}
                radius={28}
                depth={pressed ? 'dented' : 'raised'}
                contentStyle={styles.back}
                >
                <Text style={styles.backText}>Back</Text>
                </Clay>
            )}
            </Pressable>
        ) : (
            <View style={styles.backSpacer} />
        )}

        <Pressable
            accessibilityRole="button"
            accessibilityLabel={isLast ? 'Let’s go' : 'Next'}
            accessibilityState={{ busy: finishing }}
            onPress={isLast ? finish : () => setIndex((i) => Math.min(steps.length - 1, i + 1))}
            style={styles.nextWrap}
        >
            {({ pressed }) => (
            <Clay
                color={pressed ? mix(C.text, BLACK, 0.12) : C.text}
                radius={28}
                depth={pressed ? 'dented' : 'raised'}
                contentStyle={styles.next}
            >
                <Text style={styles.nextText}>{isLast ? 'Let’s go' : 'Next'}</Text>
            </Clay>
            )}
        </Pressable>
        </View>
    </View>
    </View>
);
}

const styles = StyleSheet.create({
screen: { flex: 1, backgroundColor: C.hero },
content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 52,
    paddingBottom: 28,
},
topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
},
progress: { color: C.textSoft, fontFamily: fonts.semibold, fontSize: 13 },
skip: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
skipText: { color: C.textSoft, fontFamily: fonts.semibold, fontSize: 14 },
logo: { marginTop: -4 },
stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
card: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: C.sheet,
    borderWidth: 1,
    borderColor: C.border,
    minHeight: 124,
},
cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
cardIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.raised,
},
cardTitle: { color: C.text, fontFamily: fonts.bold, fontSize: 18 },
cardBody: { color: C.textSoft, fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
back: {
    minHeight: 60,
    minWidth: 96,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
},
backText: { color: C.text, fontFamily: fonts.semibold, fontSize: 16 },
backSpacer: { width: 0 },
nextWrap: { flex: 1 },
next: { minHeight: 60, alignItems: 'center', justifyContent: 'center' },
nextText: { color: C.hero, fontFamily: fonts.bold, fontSize: 17 },
});
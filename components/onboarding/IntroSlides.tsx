import React, { useRef, useState } from 'react';
import {
Animated,
NativeScrollEvent,
NativeSyntheticEvent,
Pressable,
StatusBar,
StyleSheet,
Text,
useWindowDimensions,
View,
} from 'react-native';
import { fonts } from '@/constants/theme';
import { BLACK, C, WHITE, mix, useReduceMotion } from './shared';
import { Clay, HeroBackground, Logo, logoHeight } from './Clay';
import CharacterGroup, { STAGE_RATIO } from './CharacterGroup';

type IntroSlidesProps = {
/** Called from "Get started" and from "Skip". Leads into the nickname screen. */
onDone: () => void;
};

type Slide = { key: string; title: string; body: string };

// The same five characters stay on screen the whole time. On each slide a
// different one steps into the center. Only features that exist today.
const GROUP = ['aloha', 'mochi', 'ziggy', 'koko', 'bean'];

const SLIDES: Slide[] = [
{
    key: 'welcome',
    title: 'A little more in tune with you.',
    body: 'Build small routines, check in with yourself, and see how your days add up — at your own pace.',
},
{
    key: 'routines',
    title: 'Small steps count.',
    body: 'Tick off your Home and Work checklists. Your daily score is a quick snapshot of how today went.',
},
{
    key: 'story',
    title: 'Every day adds to your story.',
    body: 'Pick a date to revisit its progress, and save a thought, a win, or just how you felt in your diary.',
},
{
    key: 'circle',
    title: 'Keep your circle small.',
    body: 'See your friends and chat one-to-one, privately.',
},
{
    key: 'you',
    title: 'Made from your name.',
    body: 'Your nickname shapes your own character. No two are the same.',
},
];

const TOTAL_STEPS = 2; // intro, nickname, tour
const CURRENT_STEP = 1;

const TOP = 64; // below the status bar
const COPY_H = 170; // room reserved for title + body
const CONTROLS_H = 124; // dots + button + margin

export default function IntroSlides({ onDone }: IntroSlidesProps) {
const { width, height } = useWindowDimensions();
const reduceMotion = useReduceMotion();
const scrollRef = useRef<any>(null);
const scrollX = useRef(new Animated.Value(0)).current;
const [index, setIndex] = useState(0);

const isLast = index === SLIDES.length - 1;

const headerH = logoHeight(width);
const stageTop = TOP + headerH + 4;
const avail = height - stageTop - 12 - COPY_H - CONTROLS_H;
const size = Math.max(96, Math.min(avail / STAGE_RATIO, width * 0.46, 200));
const copyTop = stageTop + size * STAGE_RATIO + 12;

const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, i)));
};

const next = () => {
    if (isLast) {
    onDone();
    return;
    }
    const target = index + 1;
    scrollRef.current?.scrollTo({ x: target * width, animated: !reduceMotion });
    setIndex(target);
};

return (
    <View style={styles.screen}>
    <StatusBar barStyle="light-content" />
    <HeroBackground width={width} height={height} />

    {/* Text pages. The whole screen swipes; the group below reacts to the swipe. */}
    <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
        })}
        onMomentumScrollEnd={onMomentumEnd}
        style={StyleSheet.absoluteFill}
    >
        {SLIDES.map((s) => (
        <View key={s.key} style={{ width, paddingTop: copyTop, paddingHorizontal: 24 }}>
            <View accessible accessibilityLabel={`${s.title} ${s.body}`} style={styles.copy}>
            <Text style={styles.title}>{s.title}</Text>
            <Text style={styles.body}>{s.body}</Text>
            </View>
        </View>
        ))}
    </Animated.ScrollView>

    {/* The logo stays on every slide. */}
    <View style={[styles.logo, { top: TOP }]}>
        <Logo width={width} drop />
    </View>

    <CharacterGroup
        names={GROUP}
        size={size}
        width={width}
        active={index}
        scrollX={scrollX}
        pageWidth={width}
        pages={SLIDES.length}
        style={{ position: 'absolute', top: stageTop, left: 0 }}
    />

    {/* Top bar sits above everything */}
    <View style={styles.topBar}>
        {!isLast ? (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip intro"
            hitSlop={8}
            onPress={onDone}
            style={styles.skip}
        >
            <Text style={styles.skipText}>Skip</Text>
        </Pressable>
        ) : (
        <View />
        )}
        <View
        style={styles.steps}
        accessible
        accessibilityLabel={`Step ${CURRENT_STEP} of ${TOTAL_STEPS}`}
        >
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View key={i} style={[styles.step, i < CURRENT_STEP && styles.stepActive]} />
        ))}
        </View>
    </View>

    {/* Fixed controls: dots + button */}
    <View style={styles.controls}>
        <View
        style={styles.dots}
        accessible
        accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}
        >
        {SLIDES.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
        </View>

        <Pressable
        accessibilityRole="button"
        accessibilityLabel={isLast ? 'Get started' : 'Next'}
        onPress={next}
        >
        {({ pressed }) => (
            <Clay
            color={pressed ? mix(C.text, BLACK, 0.12) : C.text}
            radius={28}
            depth={pressed ? 'dented' : 'raised'}
            contentStyle={styles.button}
            >
            <Text style={styles.buttonText}>{isLast ? 'Get started' : 'Next'}</Text>
            </Clay>
        )}
        </Pressable>
    </View>
    </View>
);
}

const styles = StyleSheet.create({
screen: { flex: 1, backgroundColor: C.hero },
copy: { alignItems: 'center' },
title: {
    color: C.text,
    fontFamily: fonts.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    textAlign: 'center',
    maxWidth: 320,
},
body: {
    color: C.textSoft,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
    marginTop: 10,
},
logo: { position: 'absolute', left: 0, right: 0, alignItems: 'center', pointerEvents: 'none' },

topBar: {
    position: 'absolute',
    top: 44,
    left: 24,
    right: 24,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    pointerEvents: 'box-none',
},
skip: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
skipText: { color: C.textSoft, fontFamily: fonts.semibold, fontSize: 14 },
steps: { flexDirection: 'row', gap: 5 },
step: {
    width: 22,
    height: 4,
    borderRadius: 2,
    backgroundColor: mix(C.hero, WHITE, 0.2),
},
stepActive: { backgroundColor: C.text },

controls: { position: 'absolute', left: 24, right: 24, bottom: 28 },
dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
},
// The active dot is wider, so position is not signalled by colour alone.
dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: mix(C.hero, WHITE, 0.2),
},
dotActive: { width: 24, backgroundColor: C.text },
button: { minHeight: 60, alignItems: 'center', justifyContent: 'center' },
buttonText: { color: C.hero, fontFamily: fonts.bold, fontSize: 17 },
});
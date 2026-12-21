
import React, { useRef, useState } from 'react';
import {
Animated,
NativeScrollEvent,
NativeSyntheticEvent,
Pressable,
type ScrollViewInstance,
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
/** Called from "Get started" and from "Skip". Leads into account choice. */
onDone: () => void;
};

type Slide = {
key: string;
title: string;
body: string;
};

// Five characters, five parts of the Aloha experience.
const GROUP = ['aloha', 'mochi', 'ziggy', 'koko', 'bean'];

const SLIDES: Slide[] = [
{
    key: 'home',
    title: 'Find your rhythm.',
    body: 'Build small routines, check in with yourself, and keep track of your daily progress — all at your own pace.',
},
{
    key: 'city',
    title: 'A little world of your own.',
    body: 'Explore your city, discover its spaces, and see your Blobatar come to life.',
},
{
    key: 'friends',
    title: 'Your people, your space.',
    body: 'Add friends, share your presence, and stay connected through private conversations.',
},
{
    key: 'plan',
    title: 'Make every day count.',
    body: 'Organise your days with your calendar, and keep your thoughts and memories in your diary.',
},
{
    key: 'blobatar',
    title: "A character that's yours.",
    body: 'Your nickname shapes your own little companion. Make Aloha feel like your space.',
},
];

const TOTAL_STEPS = 2; // Introduction and profile setup
const CURRENT_STEP = 1;

const TOP = 64;
const COPY_H = 170;
const CONTROLS_H = 124;

export default function IntroSlides({ onDone }: IntroSlidesProps) {
const { width, height } = useWindowDimensions();
const reduceMotion = useReduceMotion();
const scrollRef = useRef<ScrollViewInstance>(null);
const scrollX = useRef(new Animated.Value(0)).current;
const [index, setIndex] = useState(0);

const isLast = index === SLIDES.length - 1;

const headerH = logoHeight(width);
const stageTop = TOP + headerH + 4;
const avail = height - stageTop - 12 - COPY_H - CONTROLS_H;
const size = Math.max(
    96,
    Math.min(avail / STAGE_RATIO, width * 0.46, 200),
);
const copyTop = stageTop + size * STAGE_RATIO + 12;

const onMomentumEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>,
) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, i)));
};

const next = () => {
    if (isLast) {
    onDone();
    return;
    }

    const target = index + 1;

    scrollRef.current?.scrollTo({
    x: target * width,
    animated: !reduceMotion,
    });

    setIndex(target);
};

return (
    <View style={styles.screen}>
    <StatusBar barStyle="light-content" />
    <HeroBackground width={width} height={height} />

    {/* Swipeable introduction content */}
    <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { x: scrollX } } }],
        { useNativeDriver: true },
        )}
        onMomentumScrollEnd={onMomentumEnd}
        style={StyleSheet.absoluteFill}
    >
        {SLIDES.map((slide) => (
        <View
            key={slide.key}
            style={{
            width,
            paddingTop: copyTop,
            paddingHorizontal: 24,
            }}
        >
            <View
            accessible
            accessibilityLabel={`${slide.title} ${slide.body}`}
            style={styles.copy}
            >
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
            </View>
        </View>
        ))}
    </Animated.ScrollView>

    {/* Persistent Aloha branding */}
    <View style={[styles.logo, { top: TOP }]}>
        <Logo width={width} drop />
    </View>

    {/* Animated Blobatar character group */}
    <CharacterGroup
        names={GROUP}
        size={size}
        width={width}
        active={index}
        scrollX={scrollX}
        pageWidth={width}
        pages={SLIDES.length}
        style={{
        position: 'absolute',
        top: stageTop,
        left: 0,
        }}
    />

    {/* Introduction progress and skip */}
    <View style={styles.topBar}>
        <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skip introduction"
        hitSlop={8}
        onPress={onDone}
        style={styles.skip}
        >
        <Text style={styles.skipText}>Skip</Text>
        </Pressable>

        <View
        style={styles.steps}
        accessible
        accessibilityLabel={`Step ${CURRENT_STEP} of ${TOTAL_STEPS}`}
        >
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
            key={i}
            style={[
                styles.step,
                i < CURRENT_STEP && styles.stepActive,
            ]}
            />
        ))}
        </View>
    </View>

    {/* Slide indicators and navigation */}
    <View style={styles.controls}>
        <View
        style={styles.dots}
        accessible
        accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}
        >
        {SLIDES.map((slide, i) => (
            <View
            key={slide.key}
            style={[
                styles.dot,
                i === index && styles.dotActive,
            ]}
            />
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
            <Text style={styles.buttonText}>
                {isLast ? 'Get started' : 'Next'}
            </Text>
            </Clay>
        )}
        </Pressable>
    </View>
    </View>
);
}

const styles = StyleSheet.create({
screen: {
    flex: 1,
    backgroundColor: C.hero,
},

copy: {
    alignItems: 'center',
},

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

logo: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
},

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

skip: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
},

skipText: {
    color: C.textSoft,
    fontFamily: fonts.semibold,
    fontSize: 14,
},

steps: {
    flexDirection: 'row',
    gap: 5,
},

step: {
    width: 22,
    height: 4,
    borderRadius: 2,
    backgroundColor: mix(C.hero, WHITE, 0.2),
},

stepActive: {
    backgroundColor: C.text,
},

controls: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 28,
},

dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
},

dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: mix(C.hero, WHITE, 0.2),
},

dotActive: {
    width: 24,
    backgroundColor: C.text,
},

button: {
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
},

buttonText: {
    color: C.hero,
    fontFamily: fonts.bold,
    fontSize: 17,
},
});

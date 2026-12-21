import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { ArrowRight, Dices, Lock, Sparkles } from 'lucide-react-native';

import { fonts } from '@/constants/theme';
import { saveUserProfile } from '@/storage/profile';

import {
  BLACK,
  C,
  WHITE,
  mix,
  useReduceMotion,
} from '@/components/onboarding/shared';

import {
  Clay,
  HeroBackground,
  Logo,
  logoHeight,
} from '@/components/onboarding/Clay';

import CharacterGroup, {
  STAGE_RATIO,
} from '@/components/onboarding/CharacterGroup';

import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';

type ProfileOnboardingProps = {
  /** Receives the saved nickname so the tour can greet the user by name. */
  onComplete: (nickname: string) => void;
};

const SUGGESTIONS = [
  { label: 'Moonchild', dot: '#C89674' },
  { label: 'Nova', dot: '#B98F88' },
  { label: 'Pixel', dot: '#91664A' },
  { label: 'Sunny', dot: '#D99B66' },
];

const EXTRA_NAMES = [
  'Boba',
  'Mochi',
  'Sprout',
  'Waffles',
  'Pebble',
  'Yuzu',
  'Clover',
  'Noodle',
  'Starlight',
  'Kitsune',
];

const TOTAL_STEPS = 2;
const CURRENT_STEP = 2;
const TOP = 52;

const PRESENCE_ONLINE = '#55A868';
const PRESENCE_OFFLINE = '#7A6258';

// Autumn Blush Oat, Dusty Rose, Cocoa Taupe & Espresso Brown Palette
const SHEET_BG = '#E8D8CE';
const INK_BORDER = '#3B2F2A';
const SHEET_HANDLE = '#B98F88';

const WELL_BG = '#DFC9BC';
const WELL_FOCUS_BG = '#FBF7F4';
const WELL_BORDER = '#B98F88';

const CHIP_BG = '#FBF7F4';
const CHIP_SELECTED_BG = '#B98F88';
const CHIP_SELECTED_EDGE = '#3B2F2A';

const INK_DARK = '#3B2F2A';
const INK_MUTED = '#7A6258';
const INK_FAINT = '#9A7E72';

const CTA_ACTIVE = '#3B2F2A';
const CTA_ACTIVE_EDGE = '#160C06';
const CTA_IDLE = '#D5C0B3';
const CTA_IDLE_EDGE = '#B98F88';

function getGreeting() {
  const h = new Date().getHours();

  if (h < 12) return 'good morning';
  if (h < 18) return 'good afternoon';

  return 'good evening';
}

export default function ProfileOnboarding({
  onComplete,
}: ProfileOnboardingProps) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();

  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [username, setUsername] = useState('');

  const pop = useRef(new Animated.Value(1)).current;
  const bubblePop = useRef(new Animated.Value(1)).current;
  const diceSpin = useRef(new Animated.Value(0)).current;

  const greeting = getGreeting();
  const trimmed = name.trim();

  // The nickname controls Blobatar personalisation.
  // Device identity remains separate and is used for Aloha identity.
  const avatarName = trimmed || 'aloha';

  const canContinue =
    trimmed.length > 0 &&
    username.length > 0 &&
    !saving;

  const bubbleText = trimmed
    ? `hi ${
        trimmed.length > 9
          ? trimmed.slice(0, 9) + '…'
          : trimmed
      }~`
    : 'hello~';

  // Animate Blobatar when the nickname changes.
  useEffect(() => {
    if (reduceMotion) return;

    pop.setValue(0.9);

    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 150,
      useNativeDriver: true,
    }).start();
  }, [avatarName, pop, reduceMotion]);

  // Load the stable device identity independently of the nickname.
  useEffect(() => {
    let cancelled = false;

    const loadUsername = async () => {
      try {
        const identity = await getDeviceIdentityV3();

        if (!identity) {
          throw new Error('Device identity is unavailable.');
        }

        if (!cancelled) {
          setUsername(identity.deviceId);
        }
      } catch (error) {
        console.error('Failed to load Aloha identity:', error);

        if (!cancelled) {
          setError(
            'Could not load your Aloha identity. Please try again.',
          );
        }
      }
    };

    loadUsername();

    return () => {
      cancelled = true;
    };
  }, []);

  // Animate the greeting bubble.
  useEffect(() => {
    if (reduceMotion) return;

    bubblePop.setValue(0.84);

    Animated.spring(bubblePop, {
      toValue: 1,
      friction: 4,
      tension: 170,
      useNativeDriver: true,
    }).start();
  }, [bubbleText, bubblePop, reduceMotion]);

  const handleContinue = async () => {
    if (!trimmed) {
      setError('Type a nickname to continue.');
      return;
    }

    if (!username) {
      setError(
        'Your Aloha identity is still loading. Please try again.',
      );
      return;
    }

    try {
      setSaving(true);
      setError('');

      await saveUserProfile(trimmed, username);

      onComplete(trimmed);
    } catch (error) {
      console.error('Failed to save profile:', error);

      setError("Couldn't save your nickname. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const pickSuggestion = (value: string) => {
    setName(value);

    if (error) {
      setError('');
    }
  };

  const rollRandomName = () => {
    const pool = [
      ...SUGGESTIONS.map((s) => s.label),
      ...EXTRA_NAMES,
    ].filter(
      (n) => n.toLowerCase() !== trimmed.toLowerCase(),
    );

    const next =
      pool[Math.floor(Math.random() * pool.length)] ?? 'Sunny';

    setName(next);

    if (error) {
      setError('');
    }

    if (!reduceMotion) {
      diceSpin.setValue(0);

      Animated.timing(diceSpin, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    }
  };

  const diceRotate = diceSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const lHeight = logoHeight(width);
  const stageTop = TOP + lHeight + 2;

  const size = Math.max(
    96,
    Math.min(
      (height * 0.23) / STAGE_RATIO,
      width * 0.4,
      168,
    ),
  );

  const stageHeight = size * STAGE_RATIO;
  const heroTotalHeight = stageTop + stageHeight + 10;

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />

      <HeroBackground width={width} height={height} />

      <KeyboardAvoidingView
        style={StyleSheet.absoluteFill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={{
            minHeight: height,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* TOP ESPRESSO / WOOD HERO STAGE */}

          <View style={{ height: heroTotalHeight, width }}>
            <View style={[styles.logo, { top: TOP }]}>
              <Logo width={width} />
            </View>

            <CharacterGroup
              names={[
                avatarName,
                'mochi',
                'ziggy',
                'koko',
                'bean',
              ]}
              size={size}
              width={width}
              active={0}
              centerScale={pop}
              style={{
                position: 'absolute',
                top: stageTop,
                left: 0,
              }}
            />

            <Animated.View
              pointerEvents="none"
              accessibilityLabel={
                trimmed
                  ? `${trimmed} is online`
                  : 'Not online yet'
              }
              style={[
                styles.bubbleWrap,
                {
                  left: Math.max(
                    12,
                    width / 2 - size * 0.62,
                  ),
                  top: stageTop + size * 0.01,
                  transform: [
                    { rotate: '-6deg' },
                    { scale: bubblePop },
                  ],
                },
              ]}
            >
              <Clay
                color={CHIP_BG}
                radius={20}
                edgeColor={INK_BORDER}
                contentStyle={styles.bubble}
              >
                <View
                  style={[
                    styles.presenceDot,
                    {
                      backgroundColor: trimmed
                        ? PRESENCE_ONLINE
                        : PRESENCE_OFFLINE,
                    },
                  ]}
                />

                <Text
                  style={styles.bubbleText}
                  numberOfLines={1}
                >
                  {bubbleText}
                </Text>
              </Clay>
            </Animated.View>
          </View>

          {/* BOTTOM PULLED-TAB BLUSH OAT SHEET */}

          <View style={styles.sheet}>
            <View style={styles.pullTabPill} />

            <View style={styles.kickerBadge}>
              <Text style={styles.kickerText}>
                {greeting}
              </Text>

              <Sparkles
                size={12}
                color={INK_DARK}
                strokeWidth={2.5}
              />
            </View>

            <Text style={styles.title}>
              what should we call you?
            </Text>

            <Text style={styles.description}>
              Your nickname brings your Blobatar to life.
              You can change your nickname anytime.
            </Text>

            <Clay
              color={focused ? WELL_FOCUS_BG : WELL_BG}
              radius={26}
              depth="dented"
              edgeColor={
                error
                  ? C.notify
                  : focused
                    ? INK_DARK
                    : WELL_BORDER
              }
              style={styles.inputWrap}
              contentStyle={styles.inputShell}
            >
              <View style={styles.inputSideSlot} />

              <TextInput
                accessibilityLabel="Your nickname"
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={24}
                placeholder="type a nickname..."
                placeholderTextColor={INK_FAINT}
                returnKeyType="done"
                selectionColor={INK_DARK}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onChangeText={(value) => {
                  setName(value);

                  if (error) {
                    setError('');
                  }
                }}
                onSubmitEditing={handleContinue}
                value={name}
                style={[
                  styles.input,
                  Platform.OS === 'web' &&
                    ({ outlineStyle: 'none' } as any),
                ]}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Randomize nickname"
                hitSlop={8}
                onPress={rollRandomName}
                style={({ pressed }) => [
                  styles.diceBtn,
                  pressed && {
                    transform: [{ scale: 0.92 }],
                  },
                ]}
              >
                <Animated.View
                  style={{
                    transform: [{ rotate: diceRotate }],
                  }}
                >
                  <Dices
                    size={18}
                    color={INK_DARK}
                    strokeWidth={2.2}
                  />
                </Animated.View>
              </Pressable>
            </Clay>

            {!!error && (
              <Text
                accessibilityRole="alert"
                style={styles.error}
              >
                {error}
              </Text>
            )}

            <View style={styles.suggestions}>
              {SUGGESTIONS.map(({ label, dot }) => {
                const selected =
                  trimmed.toLowerCase() ===
                  label.toLowerCase();

                return (
                  <Pressable
                    key={label}
                    accessibilityRole="button"
                    accessibilityLabel={`Use nickname ${label}`}
                    accessibilityState={{ selected }}
                    hitSlop={6}
                    onPress={() => pickSuggestion(label)}
                  >
                    {({ pressed }) => (
                      <Clay
                        color={
                          selected
                            ? CHIP_SELECTED_BG
                            : pressed
                              ? WELL_BG
                              : CHIP_BG
                        }
                        radius={20}
                        depth={
                          pressed ? 'dented' : 'raised'
                        }
                        edgeColor={
                          selected
                            ? CHIP_SELECTED_EDGE
                            : '#B98F88'
                        }
                        style={
                          pressed && {
                            transform: [
                              { translateY: 2 },
                            ],
                          }
                        }
                        contentStyle={styles.chip}
                      >
                        <View
                          style={[
                            styles.chipDot,
                            {
                              backgroundColor: selected
                                ? CHIP_BG
                                : dot,
                            },
                          ]}
                        />

                        <Text
                          style={[
                            styles.chipText,
                            selected &&
                              styles.chipTextSelected,
                          ]}
                        >
                          {label}
                        </Text>
                      </Clay>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue"
              accessibilityState={{
                disabled: !canContinue,
                busy: saving,
              }}
              disabled={saving}
              onPress={handleContinue}
              style={styles.buttonWrap}
            >
              {({ pressed }) => {
                const isDepressed =
                  pressed && canContinue;

                const btnColor = canContinue
                  ? isDepressed
                    ? mix(CTA_ACTIVE, BLACK, 0.12)
                    : CTA_ACTIVE
                  : CTA_IDLE;

                return (
                  <Clay
                    color={btnColor}
                    radius={28}
                    depth={
                      isDepressed ? 'dented' : 'raised'
                    }
                    edgeColor={
                      canContinue
                        ? CTA_ACTIVE_EDGE
                        : CTA_IDLE_EDGE
                    }
                    style={
                      isDepressed && {
                        transform: [
                          { translateY: 3 },
                        ],
                      }
                    }
                    contentStyle={styles.button}
                  >
                    {saving ? (
                      <ActivityIndicator color={WHITE} />
                    ) : (
                      <View style={styles.buttonContent}>
                        <Text
                          style={[
                            styles.buttonText,
                            !canContinue &&
                              styles.buttonTextIdle,
                          ]}
                        >
                          Continue
                        </Text>

                        {canContinue && (
                          <View
                            style={styles.buttonArrowPill}
                          >
                            <ArrowRight
                              size={14}
                              color={WHITE}
                              strokeWidth={2.75}
                            />
                          </View>
                        )}
                      </View>
                    )}
                  </Clay>
                );
              }}
            </Pressable>

            <View style={styles.footerRow}>
              <Lock
                size={12}
                color={INK_MUTED}
                strokeWidth={2.2}
              />

              <Text style={styles.footerText}>
                Stays on this device. Change it anytime in settings.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.topBar} pointerEvents="none">
        <View
          style={styles.steps}
          accessible
          accessibilityLabel={`Step ${CURRENT_STEP} of ${TOTAL_STEPS}`}
        >
          {Array.from({ length: TOTAL_STEPS }).map(
            (_, i) => (
              <View
                key={i}
                style={[
                  styles.step,
                  i < CURRENT_STEP && styles.stepActive,
                ]}
              />
            ),
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.hero,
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
    top: 40,
    left: 24,
    right: 24,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },

  steps: {
    flexDirection: 'row',
    gap: 5,
  },

  step: {
    width: 22,
    height: 4,
    borderRadius: 2,
    backgroundColor: mix(C.hero, WHITE, 0.22),
  },

  stepActive: {
    backgroundColor: C.text,
  },

  bubbleWrap: {
    position: 'absolute',
    maxWidth: 195,
  },

  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },

  presenceDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: INK_DARK,
  },

  bubbleText: {
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 16,
    flexShrink: 1,
  },

  sheet: {
    flex: 1,
    backgroundColor: SHEET_BG,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderTopWidth: 3.5,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: INK_BORDER,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 34,
    shadowColor: BLACK,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 14,
  },

  pullTabPill: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: SHEET_HANDLE,
    alignSelf: 'center',
    marginBottom: 14,
  },

  kickerBadge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DFC9BC',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B98F88',
    marginBottom: 8,
  },

  kickerText: {
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 12.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  title: {
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 27,
    lineHeight: 32,
    letterSpacing: -0.7,
    textAlign: 'center',
    maxWidth: 310,
    alignSelf: 'center',
  },

  description: {
    color: INK_MUTED,
    fontFamily: fonts.medium,
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 295,
    alignSelf: 'center',
    marginTop: 6,
  },

  inputWrap: {
    marginTop: 18,
  },

  inputShell: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },

  inputSideSlot: {
    width: 38,
    height: 38,
  },

  input: {
    flex: 1,
    minHeight: 52,
    paddingVertical: 0,
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 19,
    textAlign: 'center',
  },

  diceBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#D4BDB0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  error: {
    color: '#9E3E3E',
    fontFamily: fonts.semibold,
    fontSize: 13,
    marginTop: 10,
    textAlign: 'center',
  },

  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 16,
  },

  chip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 6,
  },

  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  chipText: {
    color: INK_DARK,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },

  chipTextSelected: {
    color: WHITE,
    fontFamily: fonts.bold,
  },

  buttonWrap: {
    marginTop: 22,
  },

  button: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  buttonText: {
    color: WHITE,
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: -0.2,
  },

  buttonTextIdle: {
    color: '#7A6258',
  },

  buttonArrowPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(251, 247, 244, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
  },

  footerText: {
    color: INK_MUTED,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    textAlign: 'center',
  },
});
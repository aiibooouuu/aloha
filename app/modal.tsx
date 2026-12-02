import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CloudLightning,
  CloudRain,
  Heart,
  Lock,
  Moon,
  Save,
  Sparkles,
} from 'lucide-react-native';
import {
  useLocalSearchParams,
  useRouter,
} from 'expo-router';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import {
  getDiaryEntry,
  getDiaryEntryForDate,
  saveDiaryEntry,
  type DiaryMood,
} from '@/storage/diary';
import { getLocalDateKey } from '@/storage/storage';

const MOODS: Array<{
  value: DiaryMood;
  label: string;
  description: string;
  icon: typeof Sparkles;
}> = [
  {
    value: 'great',
    label: 'Great',
    description: 'Bright & energized',
    icon: Sparkles,
  },
  {
    value: 'good',
    label: 'Good',
    description: 'Warm & content',
    icon: Heart,
  },
  {
    value: 'okay',
    label: 'Okay',
    description: 'Steady & calm',
    icon: Moon,
  },
  {
    value: 'low',
    label: 'Low',
    description: 'A little heavy',
    icon: CloudRain,
  },
  {
    value: 'rough',
    label: 'Rough',
    description: 'A difficult day',
    icon: CloudLightning,
  },
];

function getDateParts(
  dateKey: string,
): Date {
  const [year, month, day] =
    dateKey.split('-').map(Number);

  return new Date(
    year,
    month - 1,
    day,
  );
}

function formatDiaryDate(
  dateKey: string,
): string {
  return getDateParts(
    dateKey,
  ).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function getShortDate(
  dateKey: string,
) {
  const date = getDateParts(dateKey);

  return {
    weekday: date.toLocaleDateString(
      'en-US',
      {
        weekday: 'long',
      },
    ),
    month: date
      .toLocaleDateString('en-US', {
        month: 'short',
      })
      .toUpperCase(),
    day: String(
      date.getDate(),
    ).padStart(2, '0'),
  };
}

function getDateFromParam(
  value: string | undefined,
): string {
  if (
    value &&
    /^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return value;
  }

  return getLocalDateKey(new Date());
}

export default function DiaryScreen() {
  const { tokens } = useTheme();
  const router = useRouter();

  const params =
    useLocalSearchParams<{
      id?: string;
      date?: string;
    }>();

  const styles = useMemo(
    () => createStyles(tokens),
    [tokens],
  );

  const entrance = useRef(
    new Animated.Value(0),
  ).current;

  const saveScale = useRef(
    new Animated.Value(1),
  ).current;

  const moodScales = useRef(
    Object.fromEntries(
      MOODS.map((item) => [
        item.value,
        new Animated.Value(1),
      ]),
    ) as Record<
      DiaryMood,
      Animated.Value
    >,
  ).current;

  const dateKey = getDateFromParam(
    params.date,
  );

  const [entryId, setEntryId] =
    useState<string | undefined>(
      params.id,
    );

  const [title, setTitle] =
    useState('');

  const [content, setContent] =
    useState('');

  const [mood, setMood] =
    useState<DiaryMood | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [isSaving, setIsSaving] =
    useState(false);

  const [saved, setSaved] =
    useState(false);

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    }).start();
  }, [entrance]);

  useEffect(() => {
    let mounted = true;

    const loadEntry = async () => {
      setIsLoading(true);

      try {
        const existing = params.id
          ? await getDiaryEntry(
              params.id,
            )
          : await getDiaryEntryForDate(
              dateKey,
            );

        if (!mounted) {
          return;
        }

        if (existing) {
          setEntryId(existing.id);
          setTitle(existing.title);
          setContent(existing.content);
          setMood(existing.mood);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void loadEntry();

    return () => {
      mounted = false;
    };
  }, [dateKey, params.id]);

  const formattedDate = useMemo(
    () => formatDiaryDate(dateKey),
    [dateKey],
  );

  const shortDate = useMemo(
    () => getShortDate(dateKey),
    [dateKey],
  );

  const selectedMood = useMemo(
    () =>
      MOODS.find(
        (item) => item.value === mood,
      ) ?? null,
    [mood],
  );

  const handleMoodPress = (
    value: DiaryMood,
  ) => {
    const isSelected =
      mood === value;

    setMood(
      isSelected ? null : value,
    );
    setSaved(false);

    const scale =
      moodScales[value];

    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.91,
        duration: 65,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 4,
        tension: 150,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleSave = async () => {
    if (isSaving) {
      return;
    }

    setIsSaving(true);
    setSaved(false);

    Animated.sequence([
      Animated.timing(saveScale, {
        toValue: 0.97,
        duration: 70,
        useNativeDriver: true,
      }),
      Animated.spring(saveScale, {
        toValue: 1,
        friction: 5,
        tension: 110,
        useNativeDriver: true,
      }),
    ]).start();

    try {
      const entry =
        await saveDiaryEntry({
          id: entryId,
          date: dateKey,
          title: title.trim(),
          content: content.trim(),
          mood,
        });

      setEntryId(entry.id);
      setTitle(entry.title);
      setContent(entry.content);
      setMood(entry.mood);
      setSaved(true);

      setTimeout(() => {
        setSaved(false);
      }, 1800);
    } finally {
      setIsSaving(false);
    }
  };

  const translateY =
    entrance.interpolate({
      inputRange: [0, 1],
      outputRange: [16, 0],
    });

  const opacity =
    entrance.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
    });

  if (isLoading) {
    return (
      <SafeAreaView
        style={styles.safeArea}
      >
        <View
          style={styles.loading}
        >
          <View
            style={styles.loadingOrb}
          >
            <ActivityIndicator
              size="small"
              color={
                tokens.highlight
              }
            />
          </View>

          <Text
            style={styles.loadingText}
          >
            Opening your journal...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
    >
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : undefined
        }
      >
        <ScrollView
          showsVerticalScrollIndicator={
            false
          }
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            styles.content
          }
        >
          <Animated.View
            style={[
              styles.page,
              {
                opacity,
                transform: [
                  {
                    translateY,
                  },
                ],
              },
            ]}
          >
            {/* HEADER */}

            <View
              style={styles.header}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() =>
                  router.back()
                }
                style={({
                  pressed,
                }) => [
                  styles.headerButton,
                  pressed &&
                    styles.pressed,
                ]}
              >
                <ArrowLeft
                  size={20}
                  strokeWidth={2}
                  color={
                    tokens.highlight
                  }
                />
              </Pressable>

              <View
                style={styles.headerCopy}
              >
                <Text
                  style={
                    styles.headerEyebrow
                  }
                >
                  PERSONAL JOURNAL
                </Text>

                <Text
                  style={
                    styles.headerTitle
                  }
                >
                  {entryId
                    ? 'A moment for you'
                    : 'A moment for you'}
                </Text>
              </View>

              <View
                style={styles.headerButton}
              >
                <Lock
                  size={15}
                  strokeWidth={1.8}
                  color={
                    tokens.highlight
                  }
                />
              </View>
            </View>

            {/* DATE */}

            <View
              style={styles.dateCard}
            >
              <View
                style={styles.dateCalendar}
              >
                <Text
                  style={
                    styles.dateMonth
                  }
                >
                  {shortDate.month}
                </Text>

                <Text
                  style={
                    styles.dateDay
                  }
                >
                  {shortDate.day}
                </Text>
              </View>

              <View
                style={styles.dateCopy}
              >
                <Text
                  style={
                    styles.dateWeekday
                  }
                >
                  {shortDate.weekday.toUpperCase()}
                </Text>

                <Text
                  style={
                    styles.dateValue
                  }
                  numberOfLines={1}
                >
                  {formattedDate}
                </Text>

                <View
                  style={styles.privateRow}
                >
                  <View
                    style={
                      styles.privateDot
                    }
                  />

                  <Text
                    style={
                      styles.privateText
                    }
                  >
                    PRIVATE ON THIS DEVICE
                  </Text>
                </View>
              </View>

              <CalendarDays
                size={19}
                strokeWidth={1.5}
                color={
                  tokens.borderMuted
                }
              />
            </View>

            {/* INTRO */}

            <View
              style={styles.introCard}
            >
              <View
                style={styles.introAccent}
              />

              <View
                style={styles.introCopy}
              >
                <Text
                  style={
                    styles.introEyebrow
                  }
                >
                  A QUIET PLACE
                </Text>

                <Text
                  style={
                    styles.introTitle
                  }
                >
                  Take your time.
                </Text>

                <Text
                  style={
                    styles.introBody
                  }
                >
                  Write what stayed with
                  you today. It doesn't
                  need to be perfect.
                </Text>
              </View>

              <View
                style={styles.introArtwork}
              >
                <View
                  style={
                    styles.introArtworkInner
                  }
                >
                  <Sparkles
                    size={20}
                    strokeWidth={1.5}
                    color={
                      tokens.highlight
                    }
                  />
                </View>
              </View>

              <View
                pointerEvents="none"
                style={styles.introDot}
              />
            </View>

            {/* WRITING AREA */}

            <View
              style={styles.editor}
            >
              <View
                style={styles.editorHeader}
              >
                <View>
                  <Text
                    style={
                      styles.editorEyebrow
                    }
                  >
                    TODAY'S THOUGHTS
                  </Text>

                  <Text
                    style={
                      styles.editorHint
                    }
                  >
                    Put it into words.
                  </Text>
                </View>

                <View
                  style={styles.editorLock}
                >
                  <Lock
                    size={12}
                    strokeWidth={1.8}
                    color={
                      tokens.highlight
                    }
                  />
                </View>
              </View>

              <View
                style={
                  styles.editorDivider
                }
              />

              <TextInput
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  setSaved(false);
                }}
                placeholder="What would you call today?"
                placeholderTextColor={
                  tokens.highlight
                }
                style={
                  styles.titleInput
                }
                maxLength={100}
                returnKeyType="next"
                selectionColor={
                  tokens.highlight
                }
              />

              <TextInput
                value={content}
                onChangeText={(value) => {
                  setContent(value);
                  setSaved(false);
                }}
                placeholder="Start writing..."
                placeholderTextColor={
                  tokens.borderMuted
                }
                style={
                  styles.contentInput
                }
                multiline
                textAlignVertical="top"
                maxLength={10000}
                selectionColor={
                  tokens.highlight
                }
              />

              <View
                style={
                  styles.editorFooter
                }
              >
                <View
                  style={
                    styles.savedIndicator
                  }
                >
                  <View
                    style={
                      styles.savedDot
                    }
                  />

                  <Text
                    style={
                      styles.savedText
                    }
                  >
                    Saved locally
                  </Text>
                </View>

                <Text
                  style={
                    styles.characterCount
                  }
                >
                  {content.length.toLocaleString()}{' '}
                  / 10,000
                </Text>
              </View>
            </View>

            {/* MOOD */}

            <View
              style={styles.moodSection}
            >
              <View
                style={
                  styles.sectionHeader
                }
              >
                <View>
                  <Text
                    style={
                      styles.sectionEyebrow
                    }
                  >
                    HOW DID TODAY FEEL?
                  </Text>

                  <Text
                    style={
                      styles.sectionTitle
                    }
                  >
                    Choose a mood
                  </Text>
                </View>

                <Text
                  style={
                    styles.optional
                  }
                >
                  OPTIONAL
                </Text>
              </View>

              <Text
                style={
                  styles.sectionDescription
                }
              >
                A small snapshot of how
                this day felt to you.
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={
                  false
                }
                contentContainerStyle={
                  styles.moodList
                }
              >
                {MOODS.map((item) => {
                  const selected =
                    mood === item.value;

                  return (
                    <Animated.View
                      key={item.value}
                      style={{
                        transform: [
                          {
                            scale:
                              moodScales[
                                item.value
                              ],
                          },
                        ],
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Mood ${item.label}`}
                        accessibilityState={{
                          selected,
                        }}
                        onPress={() =>
                          handleMoodPress(
                            item.value,
                          )
                        }
                        style={({
                          pressed,
                        }) => [
                          styles.moodCard,
                          selected &&
                            styles.moodCardSelected,
                          pressed &&
                            styles.moodCardPressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.moodArtwork,
                            selected &&
                              styles.moodArtworkSelected,
                          ]}
                        >
                          <View
                            style={[
                              styles.moodAura,
                              selected &&
                                styles.moodAuraSelected,
                            ]}
                          />

                          <View
                            style={[
                              styles.moodIconFrame,
                              selected &&
                                styles.moodIconFrameSelected,
                            ]}
                          >
                            <item.icon
                              size={
                                selected
                                  ? 27
                                  : 24
                              }
                              strokeWidth={
                                selected
                                  ? 1.9
                                  : 1.7
                              }
                              color={
                                selected
                                  ? tokens.highlight
                                  : tokens.borderMuted
                              }
                              fill={
                                item.value ===
                                  'good' &&
                                selected
                                  ? tokens.highlight
                                  : 'none'
                              }
                            />
                          </View>

                          {selected && (
                            <View
                              style={
                                styles.selectedMark
                              }
                            >
                              <Check
                                size={9}
                                strokeWidth={2.5}
                                color={
                                  tokens.textPrimary
                                }
                              />
                            </View>
                          )}
                        </View>

                        <Text
                          style={[
                            styles.moodLabel,
                            selected &&
                              styles.moodLabelSelected,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    </Animated.View>
                  );
                })}
              </ScrollView>

              {/* MOOD DETAIL */}

              <View
                style={[
                  styles.moodDetail,
                  !selectedMood &&
                    styles.moodDetailEmpty,
                ]}
              >
                {selectedMood ? (
                  <>
                    <View
                      style={
                        styles.moodDetailIcon
                      }
                    >
                      <selectedMood.icon
                        size={17}
                        strokeWidth={1.8}
                        color={
                          tokens.highlight
                        }
                        fill={
                          selectedMood.value ===
                          'good'
                            ? tokens.highlight
                            : 'none'
                        }
                      />
                    </View>

                    <View
                      style={
                        styles.moodDetailCopy
                      }
                    >
                      <Text
                        style={
                          styles.moodDetailTitle
                        }
                      >
                        Feeling{' '}
                        {selectedMood.label.toLowerCase()}
                      </Text>

                      <Text
                        style={
                          styles.moodDetailText
                        }
                      >
                        {
                          selectedMood.description
                        }
                      </Text>
                    </View>

                    <Check
                      size={16}
                      strokeWidth={2}
                      color={
                        tokens.highlight
                      }
                    />
                  </>
                ) : (
                  <>
                    <View
                      style={
                        styles.moodEmptyIcon
                      }
                    >
                      <Sparkles
                        size={15}
                        strokeWidth={1.6}
                        color={
                          tokens.borderMuted
                        }
                      />
                    </View>

                    <Text
                      style={
                        styles.moodEmptyText
                      }
                    >
                      You can skip this if you want.
                    </Text>
                  </>
                )}
              </View>
            </View>

            {/* SAVE */}

            <Animated.View
              style={{
                transform: [
                  {
                    scale: saveScale,
                  },
                ],
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  saved
                    ? 'Diary saved'
                    : 'Save diary entry'
                }
                disabled={isSaving}
                onPress={handleSave}
                style={({
                  pressed,
                }) => [
                  styles.saveButton,
                  pressed &&
                    styles.savePressed,
                  isSaving &&
                    styles.saveDisabled,
                ]}
              >
                <View
                  style={styles.saveIcon}
                >
                  {saved ? (
                    <Check
                      size={17}
                      strokeWidth={2.2}
                      color={
                        tokens.textPrimary
                      }
                    />
                  ) : (
                    <Save
                      size={16}
                      strokeWidth={2}
                      color={
                        tokens.textPrimary
                      }
                    />
                  )}
                </View>

                <View
                  style={styles.saveCopy}
                >
                  <Text
                    style={
                      styles.saveTitle
                    }
                  >
                    {isSaving
                      ? 'Saving...'
                      : saved
                        ? 'Saved'
                        : entryId
                          ? 'Save changes'
                          : 'Save entry'}
                  </Text>

                  <Text
                    style={
                      styles.saveSubtitle
                    }
                  >
                    Saved safely on this device
                  </Text>
                </View>

                <View
                  style={styles.saveEndIcon}
                >
                  <Sparkles
                    size={16}
                    strokeWidth={1.6}
                    color={
                      tokens.highlight
                    }
                  />
                </View>
              </Pressable>
            </Animated.View>

            {/* FOOTER */}

            <View
              style={styles.footerNote}
            >
              <Lock
                size={11}
                strokeWidth={1.7}
                color={
                  tokens.borderMuted
                }
              />

              <Text
                style={
                  styles.footerText
                }
              >
                Your journal stays private
                and local to this device.
              </Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(
  t: ThemeTokens,
) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: t.bg,
    },

    keyboard: {
      flex: 1,
    },

    content: {
      paddingHorizontal: 18,
      paddingTop: 7,
      paddingBottom: 40,
    },

    page: {
      flex: 1,
    },

    pressed: {
      opacity: 0.7,
    },

    /* HEADER */

    header: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
    },

    headerButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    headerCopy: {
      flex: 1,
      marginHorizontal: 12,
    },

    headerEyebrow: {
      color: t.highlight,
      fontSize: 7,
      fontWeight: '800',
      letterSpacing: 1.7,
    },

    headerTitle: {
      color: t.textPrimary,
      fontSize: 20,
      fontWeight: '700',
      marginTop: 3,
    },

    /* DATE */

    dateCard: {
      minHeight: 99,
      marginTop: 11,
      padding: 13,
      borderRadius: 23,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      flexDirection: 'row',
      alignItems: 'center',
    },

    dateCalendar: {
      width: 61,
      height: 70,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    dateMonth: {
      color: t.highlight,
      fontSize: 8,
      fontWeight: '800',
      letterSpacing: 1.1,
    },

    dateDay: {
      color: t.textPrimary,
      fontSize: 28,
      lineHeight: 31,
      fontWeight: '700',
      marginTop: 1,
    },

    dateCopy: {
      flex: 1,
      marginLeft: 12,
      minWidth: 0,
    },

    dateWeekday: {
      color: t.highlight,
      fontSize: 7.5,
      fontWeight: '800',
      letterSpacing: 1.2,
    },

    dateValue: {
      color: t.textPrimary,
      fontSize: 13,
      fontWeight: '600',
      marginTop: 4,
    },

    privateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 7,
    },

    privateDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.highlight,
      marginRight: 5,
    },

    privateText: {
      color: t.highlight,
      opacity: 0.43,
      fontSize: 6.5,
      fontWeight: '700',
      letterSpacing: 0.7,
    },

    /* INTRO */

    introCard: {
      minHeight: 105,
      marginTop: 17,
      padding: 15,
      borderRadius: 22,
      backgroundColor: t.bgNav,
      borderWidth: 1,
      borderColor: t.borderMuted,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'hidden',
    },

    introAccent: {
      width: 3,
      alignSelf: 'stretch',
      borderRadius: 2,
      backgroundColor: t.highlight,
      opacity: 0.8,
    },

    introCopy: {
      flex: 1,
      marginLeft: 12,
      paddingRight: 5,
    },

    introEyebrow: {
      color: t.highlight,
      fontSize: 7,
      fontWeight: '800',
      letterSpacing: 1.5,
    },

    introTitle: {
      color: t.textPrimary,
      fontSize: 21,
      fontWeight: '700',
      marginTop: 4,
    },

    introBody: {
      color: t.highlight,
      opacity: 0.55,
      fontSize: 9,
      lineHeight: 14,
      marginTop: 4,
    },

    introArtwork: {
      width: 55,
      height: 55,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.borderMuted,
      transform: [
        {
          rotate: '3deg',
        },
      ],
    },

    introArtworkInner: {
      width: 40,
      height: 40,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      transform: [
        {
          rotate: '-3deg',
        },
      ],
    },

    introDot: {
      position: 'absolute',
      width: 5,
      height: 5,
      borderRadius: 3,
      right: 84,
      top: 12,
      backgroundColor: t.highlight,
      opacity: 0.22,
    },

    /* EDITOR */

    editor: {
      marginTop: 17,
      minHeight: 405,
      borderRadius: 23,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      overflow: 'hidden',
    },

    editorHeader: {
      minHeight: 63,
      paddingHorizontal: 17,
      paddingVertical: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    editorEyebrow: {
      color: t.highlight,
      fontSize: 7,
      fontWeight: '800',
      letterSpacing: 1.45,
    },

    editorHint: {
      color: t.highlight,
      opacity: 0.5,
      fontSize: 8,
      marginTop: 4,
    },

    editorLock: {
      width: 31,
      height: 31,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    editorDivider: {
      height: 1,
      marginHorizontal: 17,
      backgroundColor: t.borderMuted,
    },

    titleInput: {
      color: t.textPrimary,
      fontSize: 19,
      lineHeight: 25,
      fontWeight: '700',
      paddingHorizontal: 17,
      paddingTop: 17,
      paddingBottom: 7,
    },

    contentInput: {
      flex: 1,
      minHeight: 270,
      color: t.textPrimary,
      fontSize: 14,
      lineHeight: 23,
      paddingHorizontal: 17,
      paddingTop: 9,
      paddingBottom: 12,
    },

    editorFooter: {
      minHeight: 39,
      paddingHorizontal: 17,
      paddingBottom: 12,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },

    savedIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    savedDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.highlight,
      marginRight: 5,
    },

    savedText: {
      color: t.highlight,
      opacity: 0.52,
      fontSize: 7,
    },

    characterCount: {
      color: t.highlight,
      opacity: 0.42,
      fontSize: 7,
    },

    /* MOOD */

    moodSection: {
      marginTop: 25,
    },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },

    sectionEyebrow: {
      color: t.highlight,
      fontSize: 7,
      fontWeight: '800',
      letterSpacing: 1.45,
    },

    sectionTitle: {
      color: t.textPrimary,
      fontSize: 19,
      fontWeight: '700',
      marginTop: 4,
    },

    optional: {
      color: t.highlight,
      opacity: 0.55,
      fontSize: 6.5,
      fontWeight: '800',
      letterSpacing: 0.8,
      paddingBottom: 2,
    },

    sectionDescription: {
      color: t.highlight,
      opacity: 0.5,
      fontSize: 8.5,
      lineHeight: 14,
      marginTop: 4,
    },

    moodList: {
      paddingTop: 12,
      paddingRight: 8,
    },

    moodCard: {
      width: 68,
      minHeight: 96,
      marginRight: 8,
      paddingTop: 7,
      paddingBottom: 8,
      paddingHorizontal: 4,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    moodCardSelected: {
      backgroundColor: t.bgNav,
      borderColor: t.highlight,
    },

    moodCardPressed: {
      opacity: 0.82,
    },

    moodArtwork: {
      width: 53,
      height: 57,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.borderMuted,
      overflow: 'hidden',
      position: 'relative',
    },

    moodArtworkSelected: {
      backgroundColor: t.surfaceRaised,
      borderColor: t.highlight,
    },

    moodAura: {
      position: 'absolute',
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.highlight,
      opacity: 0.035,
    },

    moodAuraSelected: {
      width: 47,
      height: 47,
      borderRadius: 24,
      opacity: 0.11,
    },

    moodIconFrame: {
      width: 37,
      height: 37,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    moodIconFrameSelected: {
      width: 41,
      height: 41,
      borderRadius: 14,
      backgroundColor: t.bgNav,
      borderColor: t.highlight,
    },

    selectedMark: {
      position: 'absolute',
      top: 3,
      right: 3,
      width: 15,
      height: 15,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.action,
      borderWidth: 1,
      borderColor: t.bg,
    },

    moodLabel: {
      color: t.highlight,
      opacity: 0.7,
      fontSize: 8,
      fontWeight: '700',
    },

    moodLabelSelected: {
      color: t.textPrimary,
      opacity: 1,
    },

    moodDetail: {
      minHeight: 57,
      marginTop: 10,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 16,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      flexDirection: 'row',
      alignItems: 'center',
    },

    moodDetailEmpty: {
      opacity: 0.85,
    },

    moodDetailIcon: {
      width: 35,
      height: 35,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bgNav,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    moodDetailCopy: {
      flex: 1,
      marginLeft: 9,
    },

    moodDetailTitle: {
      color: t.textPrimary,
      fontSize: 9,
      fontWeight: '700',
    },

    moodDetailText: {
      color: t.highlight,
      opacity: 0.52,
      fontSize: 7.5,
      marginTop: 3,
    },

    moodEmptyIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    moodEmptyText: {
      color: t.highlight,
      opacity: 0.48,
      fontSize: 8,
      marginLeft: 8,
    },

    /* SAVE */

    saveButton: {
      minHeight: 61,
      marginTop: 21,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 19,
      backgroundColor: t.action,
      flexDirection: 'row',
      alignItems: 'center',
    },

    savePressed: {
      opacity: 0.84,
    },

    saveDisabled: {
      opacity: 0.65,
    },

    saveIcon: {
      width: 43,
      height: 43,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bgNav,
    },

    saveCopy: {
      flex: 1,
      marginLeft: 10,
    },

    saveTitle: {
      color: t.textPrimary,
      fontSize: 11,
      fontWeight: '800',
    },

    saveSubtitle: {
      color: t.textPrimary,
      opacity: 0.72,
      fontSize: 7,
      marginTop: 3,
    },

    saveEndIcon: {
      width: 35,
      height: 35,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.bgNav,
    },

    /* FOOTER */

    footerNote: {
      paddingTop: 16,
      paddingBottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },

    footerText: {
      color: t.highlight,
      opacity: 0.4,
      fontSize: 7.5,
      marginLeft: 5,
      textAlign: 'center',
    },

    /* LOADING */

    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    loadingOrb: {
      width: 48,
      height: 48,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    loadingText: {
      color: t.highlight,
      opacity: 0.55,
      fontSize: 9,
      marginTop: 9,
    },
  });
}
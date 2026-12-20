import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
ActivityIndicator,
Animated,
KeyboardAvoidingView,
Platform,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
ArrowLeft,
BookOpen,
Check,
LockKeyhole,
Save,
Sparkles,
} from 'lucide-react-native';
import Svg, { Defs, Path, Pattern, Rect, SvgUri } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import { fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';
import {
getDiaryEntry,
getDiaryEntryForDate,
saveDiaryEntry,
type DiaryMood,
} from '@/storage/diary';
import { getLocalDateKey } from '@/storage/storage';

/* -------------------------------------------------------------------------- */
/*  MOODS (EXPLICITLY EXPORTED FOR PLAN.TSX)                                  */
/* -------------------------------------------------------------------------- */

export const MOODS: Array<{
value: DiaryMood;
label: string;
description: string;
expression:
    | 'happy'
    | 'love'
    | 'sleepy'
    | 'sad'
    | 'mad'
    | 'surprised'
    | 'smug'
    | 'unsure'
    | 'scared';
seed: string;
hue: number;
tone: number;
}> = [
{
    value: 'great',
    label: 'Great',
    description: 'Bright & energized',
    expression: 'happy',
    seed: 'aloha-diary-great',
    hue: 48,
    tone: 0.72,
},
{
    value: 'good',
    label: 'Good',
    description: 'Warm & content',
    expression: 'love',
    seed: 'aloha-diary-good',
    hue: 330,
    tone: 0.68,
},
{
    value: 'okay',
    label: 'Okay',
    description: 'Steady & calm',
    expression: 'smug',
    seed: 'aloha-diary-okay',
    hue: 182,
    tone: 0.62,
},
{
    value: 'low',
    label: 'Low',
    description: 'A little heavy',
    expression: 'sad',
    seed: 'aloha-diary-low',
    hue: 224,
    tone: 0.52,
},
{
    value: 'rough',
    label: 'Rough',
    description: 'A difficult day',
    expression: 'mad',
    seed: 'aloha-diary-rough',
    hue: 12,
    tone: 0.68,
},
];

/* -------------------------------------------------------------------------- */
/*  DATE HELPERS                                                              */
/* -------------------------------------------------------------------------- */

function getDateParts(dateKey: string): Date {
const [year, month, day] = dateKey.split('-').map(Number);
return new Date(year, month - 1, day);
}

function formatDiaryDate(dateKey: string): string {
return getDateParts(dateKey).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
});
}

function getShortDate(dateKey: string) {
const date = getDateParts(dateKey);
return {
    weekday: date.toLocaleDateString('en-US', { weekday: 'long' }),
    month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(date.getDate()).padStart(2, '0'),
};
}

function getDateFromParam(value: string | undefined): string {
if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
}
return getLocalDateKey(new Date());
}

/* -------------------------------------------------------------------------- */
/*  BLOBATAR (EXPLICITLY EXPORTED FOR PLAN.TSX)                               */
/* -------------------------------------------------------------------------- */

export function getBlobatarUri(mood: (typeof MOODS)[number]): string {
const params = new URLSearchParams({
    size: '96',
    background: 'none',
    expression: mood.expression,
    hue: String(mood.hue),
    tone: String(mood.tone),
    gen: '2',
});

return `https://blobatar.dev/avatar/${encodeURIComponent(
    mood.seed,
)}?${params.toString()}`;
}

export function MoodBlob({
mood,
size = 54,
}: {
mood: (typeof MOODS)[number];
size?: number;
}) {
return <SvgUri uri={getBlobatarUri(mood)} width={size} height={size} />;
}

/* -------------------------------------------------------------------------- */
/*  Subtle Pixelated Background Texture                                       */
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

function DiaryPixelBackdrop({ surfaceColor }: { surfaceColor: string }) {
const ringTone = adjustColor(surfaceColor, 8);
const dotTone = adjustColor(surfaceColor, 4);

return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
        <Defs>
        <Pattern
            id="diaryPixelPattern"
            width={BG_TILE}
            height={BG_TILE}
            patternUnits="userSpaceOnUse"
        >
            <Path d={BG_RINGS_D} fill={ringTone} opacity={0.25} />
            <Path d={BG_DOTS_D} fill={dotTone} opacity={0.2} />
        </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#diaryPixelPattern)" />
    </Svg>
    </View>
);
}

/* -------------------------------------------------------------------------- */
/*  RULED PAPER CONSTANTS                                                     */
/* -------------------------------------------------------------------------- */

const LINE_HEIGHT = 32;
const PAPER_PAD_TOP = 12;
const PAPER_PAD_BOTTOM = 14;
const MIN_LINES = 9;
const MARGIN_X = 24;

/* -------------------------------------------------------------------------- */
/*  SCREEN                                                                    */
/* -------------------------------------------------------------------------- */

export default function DiaryScreen() {
const { tokens } = useTheme();
const router = useRouter();

const params = useLocalSearchParams<{
    id?: string;
    date?: string;
}>();

const styles = useMemo(() => createStyles(tokens), [tokens]);

const entrance = useRef(new Animated.Value(0)).current;
const saveScale = useRef(new Animated.Value(1)).current;

const moodScales = useRef(
    Object.fromEntries(
    MOODS.map((item) => [item.value, new Animated.Value(1)]),
    ) as Record<DiaryMood, Animated.Value>,
).current;

const dateKey = getDateFromParam(params.date);

const [entryId, setEntryId] = useState<string | undefined>(params.id);
const [title, setTitle] = useState('');
const [content, setContent] = useState('');
const [mood, setMood] = useState<DiaryMood | null>(null);
const [isLoading, setIsLoading] = useState(true);
const [isSaving, setIsSaving] = useState(false);
const [saved, setSaved] = useState(false);
const [textHeight, setTextHeight] = useState(0);

useEffect(() => {
    Animated.timing(entrance, {
    toValue: 1,
    duration: 340,
    useNativeDriver: true,
    }).start();
}, [entrance]);

useEffect(() => {
    let mounted = true;

    const loadEntry = async () => {
    setIsLoading(true);

    try {
        const existing = params.id
        ? await getDiaryEntry(params.id)
        : await getDiaryEntryForDate(dateKey);

        if (!mounted) return;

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

const formattedDate = useMemo(() => formatDiaryDate(dateKey), [dateKey]);
const shortDate = useMemo(() => getShortDate(dateKey), [dateKey]);

const selectedMood = useMemo(
    () => MOODS.find((item) => item.value === mood) ?? null,
    [mood],
);

const lineCount = Math.max(MIN_LINES, Math.round(textHeight / LINE_HEIGHT));
const paperHeight =
    lineCount * LINE_HEIGHT + PAPER_PAD_TOP + PAPER_PAD_BOTTOM;

const handleMoodPress = (value: DiaryMood) => {
    setMood(mood === value ? null : value);
    setSaved(false);

    const scale = moodScales[value];

    Animated.sequence([
    Animated.timing(scale, {
        toValue: 0.91,
        duration: 60,
        useNativeDriver: true,
    }),
    Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 150,
        useNativeDriver: true,
    }),
    ]).start();
};

const handleSave = async () => {
    if (isSaving) return;

    setIsSaving(true);
    setSaved(false);

    Animated.sequence([
    Animated.timing(saveScale, {
        toValue: 0.97,
        duration: 60,
        useNativeDriver: true,
    }),
    Animated.spring(saveScale, {
        toValue: 1,
        friction: 5,
        tension: 120,
        useNativeDriver: true,
    }),
    ]).start();

    try {
    const entry = await saveDiaryEntry({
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

const translateY = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
});

const opacity = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
});

if (isLoading) {
    return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
        <DiaryPixelBackdrop surfaceColor={tokens.surface} />
        <View style={styles.loading}>
        <ActivityIndicator size="small" color={tokens.action} />
        <Text style={styles.loadingText}>Opening your journal...</Text>
        </View>
    </SafeAreaView>
    );
}

return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
    <DiaryPixelBackdrop surfaceColor={tokens.surface} />

    <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
        <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsHorizontalScrollIndicator={false}
        >
        <Animated.View
            style={[
            styles.page,
            {
                opacity,
                transform: [{ translateY }],
            },
            ]}
        >
            {/* ---------------- 1. HEADER ---------------- */}
            <View style={styles.header}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => router.back()}
                style={({ pressed }) => [
                styles.backButton,
                pressed && styles.clayPressed,
                ]}
            >
                <ArrowLeft
                size={20}
                strokeWidth={2.2}
                color={tokens.textPrimary}
                />
            </Pressable>

            <View style={styles.headerCopy}>
                <Text style={styles.headerEyebrow}>DIARY / JOURNAL</Text>
                <Text style={styles.headerTitle}>A moment for you</Text>
            </View>

            <View style={styles.headerPrivacyBadge}>
                <LockKeyhole
                size={16}
                strokeWidth={2.1}
                color={tokens.highlight}
                />
            </View>
            </View>

            {/* ---------------- 2. SOLID CLAY DATE & MOOD CARD ---------------- */}
            <View style={styles.dateCard}>
            <View style={styles.dateBadgeWell}>
                <Text style={styles.dateDay}>{shortDate.day}</Text>
                <Text style={styles.dateMonth}>{shortDate.month}</Text>
            </View>

            <View style={styles.dateCopy}>
                <Text style={styles.dateWeekday}>
                {shortDate.weekday.toUpperCase()}
                </Text>
                <Text style={styles.dateValue} numberOfLines={1}>
                {formattedDate}
                </Text>

                <View style={styles.privateRow}>
                <LockKeyhole
                    size={11}
                    strokeWidth={2}
                    color={tokens.borderMuted}
                />
                <Text style={styles.privateText}>PRIVATE · THIS DEVICE</Text>
                </View>
            </View>

            {selectedMood && (
                <View style={styles.headerMoodStamp}>
                <MoodBlob mood={selectedMood} size={38} />
                </View>
            )}
            </View>

            {/* ---------------- 3. INTRO BANNER ---------------- */}
            <View style={styles.intro}>
            <View style={styles.introRule} />

            <View style={styles.introCopy}>
                <Text style={styles.introTitle}>
                A quiet place for your day.
                </Text>
                <Text style={styles.introBody}>No pressure. Just write.</Text>
            </View>

            <View style={styles.introSparkleBadge}>
                <Sparkles size={16} strokeWidth={2} color={tokens.action} />
            </View>
            </View>

            {/* ---------------- 4. RULED NOTEBOOK EDITOR (HANDWRITING FONT) ---------------- */}
            <View style={styles.editor}>
            <View style={styles.editorLabelRow}>
                <View style={styles.editorLabel}>
                <BookOpen
                    size={13}
                    strokeWidth={2.2}
                    color={tokens.highlight}
                />
                <Text style={styles.editorEyebrow}>JOURNAL PAGE</Text>
                </View>

                <View style={styles.editorStatusPill}>
                <Text style={styles.editorIndex}>
                    {content.length > 0 ? 'EDITING' : 'NEW ENTRY'}
                </Text>
                </View>
            </View>

            <View style={styles.paper}>
                <TextInput
                value={title}
                onChangeText={(value) => {
                    setTitle(value);
                    setSaved(false);
                }}
                placeholder="What would you call today?"
                placeholderTextColor={tokens.borderMuted}
                style={[
                    styles.titleInput,
                    Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                ]}
                maxLength={100}
                returnKeyType="next"
                selectionColor={tokens.action}
                />

                <View style={styles.titleRule} />

                <View style={[styles.lined, { height: paperHeight }]}>
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    {Array.from({ length: lineCount }, (_, index) => (
                    <View
                        key={`rule-${index}`}
                        style={[
                        styles.ruleLine,
                        {
                            top:
                            PAPER_PAD_TOP + (index + 1) * LINE_HEIGHT - 1,
                        },
                        ]}
                    />
                    ))}

                    <View style={styles.marginLine} />
                </View>

                <Text
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    onLayout={(event) =>
                    setTextHeight(
                        Math.round(event.nativeEvent.layout.height),
                    )
                    }
                    style={styles.mirror}
                >
                    {`${content}\n `}
                </Text>

                <TextInput
                    value={content}
                    onChangeText={(value) => {
                    setContent(value);
                    setSaved(false);
                    }}
                    placeholder="What's on your mind?"
                    placeholderTextColor={tokens.borderMuted}
                    style={[
                    styles.contentInput,
                    { height: paperHeight },
                    Platform.OS === 'web' &&
                        ({ outlineStyle: 'none' } as any),
                    ]}
                    multiline
                    scrollEnabled={false}
                    textAlignVertical="top"
                    maxLength={10000}
                    selectionColor={tokens.action}
                />
                </View>
            </View>

            <View style={styles.editorMeta}>
                <View style={styles.localIndicator}>
                <View style={styles.localDot} />
                <Text style={styles.localText}>Stored locally</Text>
                </View>

                <Text style={styles.characterCount}>
                {content.length.toLocaleString()} / 10,000
                </Text>
            </View>
            </View>

            {/* ---------------- 5. TACTILE MOOD PICKER ---------------- */}
            <View style={styles.moodSection}>
            <View style={styles.sectionHeading}>
                <View>
                <Text style={styles.sectionEyebrow}>MOOD</Text>
                <Text style={styles.sectionTitle}>How did today feel?</Text>
                </View>

                <View style={styles.optionalPill}>
                <Text style={styles.optional}>OPTIONAL</Text>
                </View>
            </View>

            <View style={styles.moodGrid}>
                {MOODS.map((item) => {
                const selected = mood === item.value;

                return (
                    <Animated.View
                    key={item.value}
                    style={[
                        styles.moodTileWrap,
                        {
                        transform: [{ scale: moodScales[item.value] }],
                        },
                    ]}
                    >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Mood ${item.label}`}
                        accessibilityState={{ selected }}
                        onPress={() => handleMoodPress(item.value)}
                        style={({ pressed }) => [
                        styles.moodTile,
                        selected && styles.moodTileSelected,
                        pressed && styles.clayPressed,
                        ]}
                    >
                        <View style={styles.moodBlob}>
                        <MoodBlob mood={item} size={42} />

                        {selected && (
                            <View style={styles.moodCheck}>
                            <Check
                                size={10}
                                strokeWidth={3}
                                color={tokens.textPrimary}
                            />
                            </View>
                        )}
                        </View>

                        <Text
                        style={[
                            styles.moodLabel,
                            selected && styles.moodLabelSelected,
                        ]}
                        numberOfLines={1}
                        >
                        {item.label}
                        </Text>
                    </Pressable>
                    </Animated.View>
                );
                })}
            </View>

            <View style={styles.moodSummaryCard}>
                {selectedMood ? (
                <>
                    <MoodBlob mood={selectedMood} size={38} />

                    <View style={styles.summaryCopy}>
                    <Text style={styles.summaryTitle}>
                        Feeling {selectedMood.label.toLowerCase()}
                    </Text>
                    <Text style={styles.summaryDescription}>
                        {selectedMood.description}
                    </Text>
                    </View>

                    <View style={styles.summaryCheckBadge}>
                    <Check
                        size={15}
                        strokeWidth={2.6}
                        color={tokens.textPrimary}
                    />
                    </View>
                </>
                ) : (
                <>
                    <Sparkles
                    size={16}
                    strokeWidth={2}
                    color={tokens.borderMuted}
                    />
                    <Text style={styles.emptyMoodText}>
                    Choose a mood or leave it blank.
                    </Text>
                </>
                )}
            </View>
            </View>

            {/* ---------------- 6. SOLID CLAY SAVE BUTTON ---------------- */}
            <Animated.View style={{ transform: [{ scale: saveScale }] }}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                saved ? 'Diary saved' : 'Save diary entry'
                }
                disabled={isSaving}
                onPress={handleSave}
                style={({ pressed }) => [
                styles.saveButton,
                saved && styles.saveButtonSaved,
                pressed && styles.clayPressed,
                isSaving && styles.saveDisabled,
                ]}
            >
                {saved ? (
                <Check
                    size={19}
                    strokeWidth={2.6}
                    color={tokens.textPrimary}
                />
                ) : (
                <Save
                    size={19}
                    strokeWidth={2.2}
                    color={tokens.textPrimary}
                />
                )}

                <Text style={styles.saveText}>
                {isSaving
                    ? 'Saving...'
                    : saved
                    ? 'Saved to journal'
                    : entryId
                    ? 'Save changes'
                    : 'Save entry'}
                </Text>
            </Pressable>
            </Animated.View>

            {/* ---------------- 7. FOOTER ---------------- */}
            <View style={styles.footer}>
            <LockKeyhole
                size={12}
                strokeWidth={2}
                color={tokens.borderMuted}
            />
            <Text style={styles.footerText}>
                Private by default · Stored on this device
            </Text>
            </View>
        </Animated.View>
        </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
);
}

/* -------------------------------------------------------------------------- */
/*  STYLES                                                                    */
/* -------------------------------------------------------------------------- */

function createStyles(t: ThemeTokens) {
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

    keyboard: {
    flex: 1,
    },

    content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
    },

    page: {
    flex: 1,
    },

    clayPressed: {
    transform: [{ translateY: 1.5 }],
    },

    header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3,
    borderBottomColor: surfaceBottomLip,
    },

    headerCopy: {
    flex: 1,
    marginLeft: 12,
    },

    headerEyebrow: {
    color: t.highlight,
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 1.5,
    },

    headerTitle: {
    color: t.textPrimary,
    fontSize: 24,
    lineHeight: 30,
    fontFamily: fonts.handwriting,
    marginTop: 1,
    },

    headerPrivacyBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    dateCard: {
    marginTop: 16,
    padding: 14,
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

    dateBadgeWell: {
    width: 58,
    height: 60,
    borderRadius: 16,
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    alignItems: 'center',
    justifyContent: 'center',
    },

    dateDay: {
    color: t.textPrimary,
    fontSize: 24,
    lineHeight: 26,
    fontFamily: fonts.bold,
    },

    dateMonth: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.2,
    marginTop: 1,
    },

    dateCopy: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'center',
    },

    dateWeekday: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.3,
    },

    dateValue: {
    color: t.textPrimary,
    fontSize: 14.5,
    fontFamily: fonts.bold,
    marginTop: 2,
    },

    privateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    },

    privateText: {
    color: t.borderMuted,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.7,
    marginLeft: 5,
    },

    headerMoodStamp: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    },

    intro: {
    marginTop: 18,
    marginBottom: 6,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    },

    introRule: {
    width: 4,
    height: 36,
    borderRadius: 2,
    backgroundColor: t.action,
    marginRight: 12,
    },

    introCopy: {
    flex: 1,
    },

    introTitle: {
    color: t.textPrimary,
    fontSize: 18,
    lineHeight: 24,
    fontFamily: fonts.handwriting,
    },

    introBody: {
    color: t.borderMuted,
    fontSize: 12,
    fontFamily: fonts.medium,
    marginTop: 2,
    },

    introSparkleBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    alignItems: 'center',
    justifyContent: 'center',
    },

    editor: {
    marginTop: 14,
    },

    editorLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    },

    editorLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    },

    editorEyebrow: {
    color: t.highlight,
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    },

    editorStatusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    editorIndex: {
    color: t.borderMuted,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.8,
    },

    paper: {
    borderRadius: 22,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 4,
    borderBottomColor: surfaceBottomLip,
    overflow: 'hidden',
    },

    /* TITLE INPUT: Uses Shadows Into Light Handwriting Font */
    titleInput: {
      color: t.textPrimary,
      fontSize: 24,
      lineHeight: 32,
      fontFamily: fonts.handwriting,
      paddingLeft: MARGIN_X + 12,
      paddingRight: 16,
      paddingTop: 15,
      paddingBottom: 12,
    },

    titleRule: {
    height: 1.5,
    backgroundColor: t.borderMuted,
    opacity: 0.65,
    },

    lined: {
    position: 'relative',
    },

    ruleLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: t.borderMuted,
    opacity: 0.35,
    },

    marginLine: {
    position: 'absolute',
    left: MARGIN_X,
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: t.action,
    opacity: 0.45,
    },

    mirror: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: PAPER_PAD_TOP,
    opacity: 0,
    color: t.textPrimary,
    fontSize: 21,
    fontFamily: fonts.handwriting,
    lineHeight: LINE_HEIGHT,
    paddingLeft: MARGIN_X + 12,
    paddingRight: 16,
    },

    /* CONTENT INPUT: Uses Shadows Into Light Handwriting Font */
    contentInput: {
      color: t.textPrimary,
      fontSize: 21,
      fontFamily: fonts.handwriting,
      lineHeight: LINE_HEIGHT,
      paddingLeft: MARGIN_X + 12,
      paddingRight: 16,
      paddingTop: PAPER_PAD_TOP,
      paddingBottom: PAPER_PAD_BOTTOM,
    },

    editorMeta: {
    marginTop: 8,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    localIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    },

    localDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: t.action,
    },

    localText: {
    color: t.borderMuted,
    fontSize: 11,
    fontFamily: fonts.medium,
    marginLeft: 6,
    },

    characterCount: {
    color: t.borderMuted,
    fontSize: 11,
    fontFamily: fonts.semibold,
    },

    moodSection: {
    marginTop: 22,
    },

    sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    },

    sectionEyebrow: {
    color: t.highlight,
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    },

    sectionTitle: {
    color: t.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontFamily: fonts.handwriting,
    marginTop: 2,
    },

    optionalPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    optional: {
    color: t.borderMuted,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.8,
    },

    moodGrid: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    },

    moodTileWrap: {
    flex: 1,
    height: 84,
    },

    moodTile: {
    flex: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3,
    borderBottomColor: surfaceBottomLip,
    },

    moodTileSelected: {
    backgroundColor: surfaceWell,
    borderColor: t.action,
    borderTopColor: actionTopRim,
    borderBottomColor: actionBottomLip,
    },

    moodBlob: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    },

    moodCheck: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.action,
    },

    moodLabel: {
    color: t.borderMuted,
    fontSize: 11.5,
    fontFamily: fonts.semibold,
    marginTop: 5,
    },

    moodLabelSelected: {
    color: t.textPrimary,
    fontFamily: fonts.bold,
    },

    moodSummaryCard: {
    minHeight: 58,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3,
    borderBottomColor: surfaceBottomLip,
    flexDirection: 'row',
    alignItems: 'center',
    },

    summaryCopy: {
    flex: 1,
    marginLeft: 12,
    },

    summaryTitle: {
    color: t.textPrimary,
    fontSize: 13.5,
    fontFamily: fonts.bold,
    },

    summaryDescription: {
    color: t.borderMuted,
    fontSize: 11.5,
    fontFamily: fonts.medium,
    marginTop: 2,
    },

    summaryCheckBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: t.action,
    alignItems: 'center',
    justifyContent: 'center',
    },

    emptyMoodText: {
    color: t.borderMuted,
    fontSize: 12,
    fontFamily: fonts.medium,
    marginLeft: 10,
    },

    saveButton: {
    minHeight: 56,
    marginTop: 20,
    borderRadius: 20,
    paddingHorizontal: 20,
    backgroundColor: t.action,
    borderWidth: 1,
    borderColor: actionBottomLip,
    borderTopColor: actionTopRim,
    borderBottomWidth: 4,
    borderBottomColor: actionBottomLip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    },

    saveButtonSaved: {
    backgroundColor: t.celebrate,
    },

    saveDisabled: {
    opacity: 0.6,
    },

    saveText: {
    color: t.textPrimary,
    fontSize: 15.5,
    fontFamily: fonts.bold,
    },

    footer: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    },

    footerText: {
    color: t.borderMuted,
    fontSize: 11,
    fontFamily: fonts.medium,
    textAlign: 'center',
    },

    loading: {
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    },

    loadingText: {
    color: t.borderMuted,
    fontSize: 13,
    fontFamily: fonts.medium,
    marginTop: 10,
    },
});
}
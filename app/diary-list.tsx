import React, { useCallback, useMemo, useState } from 'react';
import {
ActivityIndicator,
Pressable,
ScrollView,
StyleSheet,
Text,
View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
ArrowLeft,
ChevronRight,
FileText,
Lock,
Plus,
Sparkles,
} from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Defs, Path, Pattern, Rect, SvgUri } from 'react-native-svg';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';
import { fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';
import {
getDiaryEntries,
type DiaryEntry,
type DiaryMood,
} from '@/storage/diary';

/* -------------------------------------------------------------------------- */
/*  MOODS                                                                     */
/* -------------------------------------------------------------------------- */

const MOODS: Array<{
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
/*  BLOBATAR                                                                  */
/* -------------------------------------------------------------------------- */

function getMood(mood: DiaryMood) {
return MOODS.find((item) => item.value === mood);
}

function getBlobatarUri(mood: (typeof MOODS)[number]): string {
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

function MoodBlob({
mood,
size = 34,
}: {
mood: (typeof MOODS)[number];
size?: number;
}) {
return <SvgUri uri={getBlobatarUri(mood)} width={size} height={size} />;
}

/* -------------------------------------------------------------------------- */
/*  Subtle Pixelated Background Texture (Matches Home, Friends, Plan & Diary) */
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

function DiaryListPixelBackdrop({ surfaceColor }: { surfaceColor: string }) {
const ringTone = adjustColor(surfaceColor, 8);
const dotTone = adjustColor(surfaceColor, 4);

return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
        <Defs>
        <Pattern
            id="diaryListPixelPattern"
            width={BG_TILE}
            height={BG_TILE}
            patternUnits="userSpaceOnUse"
        >
            <Path d={BG_RINGS_D} fill={ringTone} opacity={0.25} />
            <Path d={BG_DOTS_D} fill={dotTone} opacity={0.2} />
        </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#diaryListPixelPattern)" />
    </Svg>
    </View>
);
}

/* -------------------------------------------------------------------------- */
/*  DATE HELPERS                                                              */
/* -------------------------------------------------------------------------- */

function getDateParts(dateKey: string): Date {
const [year, month, day] = dateKey.split('-').map(Number);
return new Date(year, month - 1, day);
}

function formatEntryDate(dateKey: string): string {
return getDateParts(dateKey).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
});
}

function formatWeekday(dateKey: string): string {
return getDateParts(dateKey).toLocaleDateString('en-US', {
    weekday: 'long',
});
}

function formatMonth(dateKey: string): string {
return getDateParts(dateKey)
    .toLocaleDateString('en-US', { month: 'short' })
    .toUpperCase();
}

function getDay(dateKey: string): string {
return dateKey.slice(8, 10);
}

function getPreview(content: string): string {
const clean = content.replace(/\s+/g, ' ').trim();
if (!clean) {
    return 'A quiet moment, kept without words.';
}
if (clean.length <= 105) {
    return clean;
}
return `${clean.slice(0, 102).trim()}...`;
}

/* -------------------------------------------------------------------------- */
/*  SCREEN                                                                    */
/* -------------------------------------------------------------------------- */

export default function DiaryListScreen() {
const { tokens } = useTheme();
const router = useRouter();

const styles = useMemo(() => createStyles(tokens), [tokens]);

const [entries, setEntries] = useState<DiaryEntry[]>([]);
const [isLoading, setIsLoading] = useState(true);

const loadEntries = useCallback(async () => {
    setIsLoading(true);

    try {
    const storedEntries = await getDiaryEntries();
    setEntries(storedEntries);
    } finally {
    setIsLoading(false);
    }
}, []);

useFocusEffect(
    useCallback(() => {
    void loadEntries();
    }, [loadEntries]),
);

const handleBack = () => {
    router.back();
};

const handleNewEntry = () => {
    router.push('/diary');
};

const handleOpenEntry = (entry: DiaryEntry) => {
    router.push({
    pathname: '/diary',
    params: {
        id: entry.id,
        date: entry.date,
    },
    });
};

const latestEntry = entries[0];
const olderEntries = entries.slice(1);
const latestMood = latestEntry?.mood ? getMood(latestEntry.mood) : null;

return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
    <DiaryListPixelBackdrop surfaceColor={tokens.surface} />

    <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
    >
        {/* ============================================================ */}
        {/* HEADER                                                       */}
        {/* ============================================================ */}

        <View style={styles.header}>
        <View style={styles.headerLeft}>
            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleBack}
            style={({ pressed }) => [
                styles.iconButton,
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
            <Text style={styles.eyebrow}>PERSONAL JOURNAL</Text>
            <Text style={styles.title}>Journal</Text>
            </View>
        </View>

        <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create new diary entry"
            onPress={handleNewEntry}
            style={({ pressed }) => [
            styles.newButtonLip,
            pressed && styles.clayPressed,
            ]}
        >
            <View style={styles.newButtonFace}>
            <Plus size={20} strokeWidth={2.5} color={tokens.textPrimary} />
            </View>
        </Pressable>
        </View>

        {/* ============================================================ */}
        {/* INTRO BANNER                                                 */}
        {/* ============================================================ */}

        <View style={styles.introCard}>
        <View style={styles.introCopy}>
            <Text style={styles.introEyebrow}>YOUR DAYS</Text>
            <Text style={styles.introTitle}>Keep what matters.</Text>
            <Text style={styles.introBody}>
            A little place for the moments you want to remember.
            </Text>
        </View>

        <View style={styles.introMark}>
            <Sparkles size={20} strokeWidth={2} color={tokens.action} />
        </View>
        </View>

        {/* ============================================================ */}
        {/* META ROW                                                     */}
        {/* ============================================================ */}

        {!isLoading && (
        <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
            <Text style={styles.metaNumber}>{entries.length}</Text>
            <Text style={styles.metaLabel}>
                {entries.length === 1 ? 'ENTRY' : 'ENTRIES'}
            </Text>
            </View>

            <View style={styles.metaPrivate}>
            <Lock size={12} strokeWidth={2} color={tokens.borderMuted} />
            <Text style={styles.metaPrivateText}>PRIVATE · LOCAL</Text>
            </View>
        </View>
        )}

        {/* ============================================================ */}
        {/* LOADING / EMPTY / ENTRIES                                    */}
        {/* ============================================================ */}

        {isLoading ? (
        <View style={styles.loading}>
            <ActivityIndicator size="small" color={tokens.action} />
            <Text style={styles.loadingText}>Opening your journal...</Text>
        </View>
        ) : entries.length === 0 ? (
        <View style={styles.empty}>
            <View style={styles.emptyIcon}>
            <FileText size={26} strokeWidth={2} color={tokens.action} />
            </View>

            <Text style={styles.emptyEyebrow}>YOUR FIRST PAGE</Text>
            <Text style={styles.emptyTitle}>Nothing written yet.</Text>
            <Text style={styles.emptyBody}>
            Start with a thought, a feeling, or something small you want to
            remember.
            </Text>

            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Write your first diary entry"
            onPress={handleNewEntry}
            style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.clayPressed,
            ]}
            >
            <Plus size={18} strokeWidth={2.5} color={tokens.textPrimary} />
            <Text style={styles.primaryButtonText}>
                Write your first entry
            </Text>
            </Pressable>

            <View style={styles.emptyHint}>
            <Lock size={11} strokeWidth={2} color={tokens.borderMuted} />
            <Text style={styles.emptyHintText}>
                Your journal stays on this device.
            </Text>
            </View>
        </View>
        ) : (
        <>
            {/* ======================================================== */}
            {/* MOST RECENT                                              */}
            {/* ======================================================== */}

            {latestEntry && (
            <View style={styles.latestSection}>
                <View style={styles.sectionHeader}>
                <View>
                    <Text style={styles.sectionEyebrow}>MOST RECENT</Text>
                    <Text style={styles.sectionTitle}>A moment for you</Text>
                </View>

                <View style={styles.sectionMark}>
                    <Sparkles
                    size={16}
                    strokeWidth={2}
                    color={tokens.highlight}
                    />
                </View>
                </View>

                <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open diary entry from ${formatEntryDate(
                    latestEntry.date,
                )}`}
                onPress={() => handleOpenEntry(latestEntry)}
                style={({ pressed }) => [
                    styles.latestCard,
                    pressed && styles.clayPressed,
                ]}
                >
                <View style={styles.latestDate}>
                    <Text style={styles.latestMonth}>
                    {formatMonth(latestEntry.date)}
                    </Text>
                    <Text style={styles.latestDay}>
                    {getDay(latestEntry.date)}
                    </Text>
                    <Text style={styles.latestWeekday}>
                    {formatWeekday(latestEntry.date)}
                    </Text>
                </View>

                <View style={styles.latestDivider} />

                <View style={styles.latestContent}>
                    <View style={styles.latestTop}>
                    <Text style={styles.latestDateText}>
                        {formatEntryDate(latestEntry.date).toUpperCase()}
                    </Text>

                    {latestMood && (
                        <View style={styles.latestMoodBlob}>
                        <MoodBlob mood={latestMood} size={32} />
                        </View>
                    )}
                    </View>

                    <Text style={styles.latestTitle} numberOfLines={1}>
                    {latestEntry.title.trim() || 'A moment for you'}
                    </Text>

                    <Text style={styles.latestPreview} numberOfLines={2}>
                    {getPreview(latestEntry.content)}
                    </Text>

                    <View style={styles.latestBottom}>
                    <Text style={styles.latestMoodText}>
                        {latestMood
                        ? `${latestMood.label} · ${latestMood.description}`
                        : 'A moment kept'}
                    </Text>

                    <View style={styles.arrowButton}>
                        <ChevronRight
                        size={16}
                        strokeWidth={2.2}
                        color={tokens.highlight}
                        />
                    </View>
                    </View>
                </View>
                </Pressable>
            </View>
            )}

            {/* ======================================================== */}
            {/* OLDER ENTRIES                                            */}
            {/* ======================================================== */}

            {olderEntries.length > 0 && (
            <View style={styles.olderSection}>
                <View style={styles.sectionHeader}>
                <View>
                    <Text style={styles.sectionEyebrow}>YOUR JOURNAL</Text>
                    <Text style={styles.sectionTitle}>Moments kept</Text>
                </View>

                <View style={styles.countPill}>
                    <Text style={styles.olderCount}>{olderEntries.length}</Text>
                </View>
                </View>

                <View style={styles.entriesList}>
                {olderEntries.map((entry) => {
                    const entryMood = entry.mood ? getMood(entry.mood) : null;

                    return (
                    <Pressable
                        key={entry.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Open diary entry from ${formatEntryDate(
                        entry.date,
                        )}`}
                        onPress={() => handleOpenEntry(entry)}
                        style={({ pressed }) => [
                        styles.entryCard,
                        pressed && styles.clayPressed,
                        ]}
                    >
                        <View style={styles.entryDate}>
                        <Text style={styles.entryDay}>
                            {getDay(entry.date)}
                        </Text>
                        <Text style={styles.entryMonth}>
                            {formatMonth(entry.date)}
                        </Text>
                        </View>

                        <View style={styles.entryDivider} />

                        <View style={styles.entryContent}>
                        <View style={styles.entryTop}>
                            <Text style={styles.entryWeekday}>
                            {formatWeekday(entry.date)}
                            </Text>

                            {entryMood && (
                            <View style={styles.entryMood}>
                                <MoodBlob mood={entryMood} size={26} />
                            </View>
                            )}
                        </View>

                        <Text style={styles.entryTitle} numberOfLines={1}>
                            {entry.title.trim() || 'A moment for you'}
                        </Text>

                        <Text style={styles.entryPreview} numberOfLines={2}>
                            {getPreview(entry.content)}
                        </Text>
                        </View>

                        <ChevronRight
                        size={18}
                        strokeWidth={2.2}
                        color={tokens.borderMuted}
                        />
                    </Pressable>
                    );
                })}
                </View>
            </View>
            )}
        </>
        )}

        {/* ============================================================ */}
        {/* FOOTER                                                       */}
        {/* ============================================================ */}

        <View style={styles.bottomNote}>
        <Lock size={12} strokeWidth={2} color={tokens.borderMuted} />
        <Text style={styles.bottomNoteText}>
            Your journal stays private and local to this device.
        </Text>
        </View>
    </ScrollView>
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

    content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
    },

    clayPressed: {
    transform: [{ translateY: 1.5 }],
    },

    /* HEADER */
    header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    },

    iconButton: {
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
    marginLeft: 12,
    },

    eyebrow: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    },

    title: {
    color: t.textPrimary,
    fontSize: 22,
    fontFamily: fonts.bold,
    marginTop: 1,
    },

    newButtonLip: {
    borderRadius: 15,
    backgroundColor: actionBottomLip,
    paddingBottom: 3,
    },

    newButtonFace: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.action,
    borderWidth: 1,
    borderColor: actionBottomLip,
    borderTopColor: actionTopRim,
    },

    /* INTRO BANNER */
    introCard: {
    marginTop: 18,
    minHeight: 104,
    padding: 18,
    borderRadius: 22,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3.5,
    borderBottomColor: surfaceBottomLip,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
    },

    introCopy: {
    paddingRight: 60,
    },

    introEyebrow: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    },

    introTitle: {
    color: t.textPrimary,
    fontSize: 21,
    fontFamily: fonts.bold,
    marginTop: 3,
    },

    introBody: {
    color: t.borderMuted,
    fontSize: 12,
    fontFamily: fonts.medium,
    marginTop: 3,
    maxWidth: 240,
    },

    introMark: {
    position: 'absolute',
    right: 16,
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    /* META */
    metaRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: surfaceWell,
    marginTop: 4,
    },

    metaLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    },

    metaNumber: {
    color: t.textPrimary,
    fontSize: 18,
    fontFamily: fonts.bold,
    },

    metaLabel: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 0.9,
    marginLeft: 5,
    },

    metaPrivate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    },

    metaPrivateText: {
    color: t.highlight,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.65,
    },

    /* SECTIONS */
    latestSection: {
    marginTop: 24,
    },

    olderSection: {
    marginTop: 28,
    },

    sectionHeader: {
    minHeight: 38,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    sectionEyebrow: {
    color: t.highlight,
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    },

    sectionTitle: {
    color: t.textPrimary,
    fontSize: 19,
    fontFamily: fonts.bold,
    marginTop: 2,
    },

    sectionMark: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 2.5,
    borderBottomColor: surfaceBottomLip,
    },

    countPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 2,
    borderBottomColor: surfaceBottomLip,
    },

    olderCount: {
    color: t.textPrimary,
    fontSize: 12,
    fontFamily: fonts.bold,
    },

    /* MOST RECENT CARD */
    latestCard: {
    minHeight: 152,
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

    latestDate: {
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
    },

    latestMonth: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1,
    },

    latestDay: {
    color: t.textPrimary,
    fontSize: 27,
    lineHeight: 29,
    fontFamily: fonts.bold,
    marginTop: 2,
    },

    latestWeekday: {
    color: t.borderMuted,
    fontSize: 9,
    fontFamily: fonts.semibold,
    marginTop: 2,
    },

    latestDivider: {
    width: 1,
    alignSelf: 'stretch',
    marginHorizontal: 12,
    backgroundColor: surfaceWell,
    },

    latestContent: {
    flex: 1,
    minWidth: 0,
    },

    latestTop: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    latestDateText: {
    color: t.borderMuted,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.6,
    },

    latestMoodBlob: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    latestTitle: {
    color: t.textPrimary,
    fontSize: 16.5,
    fontFamily: fonts.bold,
    marginTop: 2,
    },

    latestPreview: {
    color: t.borderMuted,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.medium,
    marginTop: 4,
    },

    latestBottom: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    latestMoodText: {
    color: t.highlight,
    fontSize: 11,
    fontFamily: fonts.semibold,
    flex: 1,
    },

    arrowButton: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    marginLeft: 8,
    },

    /* OLDER ENTRIES LIST */
    entriesList: {
    gap: 10,
    },

    entryCard: {
    minHeight: 88,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3.5,
    borderBottomColor: surfaceBottomLip,
    flexDirection: 'row',
    alignItems: 'center',
    },

    entryDate: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    },

    entryDay: {
    color: t.textPrimary,
    fontSize: 22,
    lineHeight: 24,
    fontFamily: fonts.bold,
    },

    entryMonth: {
    color: t.highlight,
    fontSize: 9.5,
    fontFamily: fonts.bold,
    letterSpacing: 0.9,
    marginTop: 1,
    },

    entryDivider: {
    width: 1,
    height: 46,
    backgroundColor: surfaceWell,
    marginHorizontal: 12,
    },

    entryContent: {
    flex: 1,
    minWidth: 0,
    },

    entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    },

    entryWeekday: {
    color: t.borderMuted,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 0.6,
    },

    entryMood: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    entryTitle: {
    color: t.textPrimary,
    fontSize: 14,
    fontFamily: fonts.bold,
    marginTop: 2,
    },

    entryPreview: {
    color: t.borderMuted,
    fontSize: 11.5,
    lineHeight: 15,
    fontFamily: fonts.medium,
    marginTop: 2,
    },

    /* EMPTY STATE */
    empty: {
    minHeight: 380,
    marginTop: 22,
    borderRadius: 24,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 4,
    borderBottomColor: surfaceBottomLip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 25,
    paddingVertical: 32,
    },

    emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1.5,
    borderColor: t.borderMuted,
    },

    emptyEyebrow: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    marginTop: 16,
    },

    emptyTitle: {
    color: t.textPrimary,
    fontSize: 21,
    fontFamily: fonts.bold,
    marginTop: 4,
    },

    emptyBody: {
    color: t.borderMuted,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: fonts.medium,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 270,
    },

    primaryButton: {
    minHeight: 52,
    paddingHorizontal: 22,
    marginTop: 22,
    borderRadius: 18,
    backgroundColor: t.action,
    borderWidth: 1,
    borderColor: actionBottomLip,
    borderTopColor: actionTopRim,
    borderBottomWidth: 3.5,
    borderBottomColor: actionBottomLip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    },

    primaryButtonText: {
    color: t.textPrimary,
    fontSize: 14,
    fontFamily: fonts.bold,
    },

    emptyHint: {
    minHeight: 34,
    paddingHorizontal: 12,
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    },

    emptyHintText: {
    color: t.highlight,
    fontSize: 11,
    fontFamily: fonts.semibold,
    },

    /* LOADING */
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

    /* FOOTER */
    bottomNote: {
    paddingTop: 24,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    },

    bottomNoteText: {
    color: t.borderMuted,
    fontSize: 11,
    fontFamily: fonts.medium,
    textAlign: 'center',
    },
});
}
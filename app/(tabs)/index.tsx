import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Moon,
  Plus,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect } from 'react-native-svg';
import ProfileModal from '@/components/ProfileModal';
import MascotAvatar, { type MascotInteraction } from '@/components/MascotAvatar';
import { adjustColor } from '@/components/ClaySurface';
import { useTheme } from '@/contexts/theme-context';
import { fonts } from '@/constants/theme';
import homeQuotes from '@/data/homeQuotes.json';
import WeightDots from '@/components/WeightDots';
import MetricCard from '@/components/MetricCard';
import AddTaskModal from '@/components/AddTaskModal';
import { createStyles } from '@/components/HomeStyles';
import {
  INITIAL_HOME_ITEMS,
  INITIAL_WORK_ITEMS,
  computeDomainScore,
  computeCompositeScore,
  getDailyQuote,
  getWeeklyScores,
  type WeeklyScore,
  type HomeMode,
} from '@/components/homeModel';
import {
  getDailyHistory,
  getLocalDateKey,
  getStorageItem,
  setStorageItem,
  STORAGE_KEYS,
} from '@/storage/storage';
import {
  ensureCurrentDay,
  initializeCurrentDay,
  updateCurrentDay,
} from '@/storage/dayController';
import type { ChecklistItem, DailyRecord } from '@/types/home';
import { calculateStreakStats, type StreakStats } from '@/streakEngine';
import { getUserProfile, type UserProfile } from '@/storage/profile';
import BlobatarCompanion from '@/components/BlobatarCompanion';
import BlobatarAvatar from '@/components/BlobatarAvatar';

import { SafeAreaView } from 'react-native-safe-area-context';
import { consumeLoginStreakCelebration } from '@/storage/loginStreak';
import type { LoginStreak } from '@/storage/loginStreak';
import SeasonalParticleLayer from '@/components/SeasonalParticleLayer';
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

function HomePixelBackdrop({ surfaceColor }: { surfaceColor: string }) {
  const ringTone = adjustColor(surfaceColor, 8);
  const dotTone = adjustColor(surfaceColor, 4);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="homePixelPattern"
            width={BG_TILE}
            height={BG_TILE}
            patternUnits="userSpaceOnUse"
          >
            <Path d={BG_RINGS_D} fill={ringTone} opacity={0.25} />
            <Path d={BG_DOTS_D} fill={dotTone} opacity={0.2} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#homePixelPattern)" />
      </Svg>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*  Thicker, Longer, Prominent 72-Dash Score Ring                             */
/* -------------------------------------------------------------------------- */

function DashedScoreGauge({
  score,
  size = 272,
  tokens,
}: {
  score: number;
  size?: number;
  tokens: any;
}) {
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2 - 2;
  const center = size / 2;
  const totalDashes = 72; // Fewer dashes so each one is longer & wider
  const clampedScore = Math.min(100, Math.max(0, score));
  const activeCount = Math.round((clampedScore / 100) * totalDashes);

  const dashes = useMemo(() => {
    const items = [];
    for (let i = 0; i < totalDashes; i++) {
      const angle = (i * 360) / totalDashes - 90;
      const rad = (angle * Math.PI) / 180;
      const isActive = i < activeCount;

      const innerRadius = radius - strokeWidth + 4;
      const x1 = center + innerRadius * Math.cos(rad);
      const y1 = center + innerRadius * Math.sin(rad);
      const x2 = center + radius * Math.cos(rad);
      const y2 = center + radius * Math.sin(rad);

      items.push({
        id: i,
        x1,
        y1,
        x2,
        y2,
        isActive,
      });
    }
    return items;
  }, [activeCount, radius, center]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {dashes.map((dash) => (
        <Line
          key={dash.id}
          x1={dash.x1}
          y1={dash.y1}
          x2={dash.x2}
          y2={dash.y2}
          stroke={dash.isActive ? tokens.action : tokens.borderMuted}
          strokeWidth={6.5} // Thicker dashes
          strokeOpacity={dash.isActive ? 1 : 0.35}
          strokeLinecap="round"
        />
      ))}
    </Svg>
  );
}


/* -------------------------------------------------------------------------- */
/*  Weekly trend chart: measured width, so dots, line and labels stay true    */
/* -------------------------------------------------------------------------- */

const CHART_H = 84;
const CHART_PAD_X = 12;
const CHART_PAD_TOP = 12;
const CHART_PAD_BOTTOM = 14;

function WeekChart({
  weeklyScores,
  tokens,
  styles,
}: {
  weeklyScores: WeeklyScore[];
  tokens: any;
  styles: any;
}) {
  const [width, setWidth] = useState(0);
  const count = weeklyScores.length;
  const baseY = CHART_H - CHART_PAD_BOTTOM + 6;

  const { pts, runs } = useMemo(() => {
    const recorded = weeklyScores
      .map((entry) => entry.score)
      .filter((value): value is number => value !== null);

    // Zoom the vertical range to the data so the line is never pinned to an edge.
    let lo = 0;
    let hi = 100;
    if (recorded.length > 0) {
      lo = Math.max(0, Math.min(...recorded) - 12);
      hi = Math.min(100, Math.max(...recorded) + 12);
      if (hi - lo < 30) {
        const mid = (hi + lo) / 2;
        lo = Math.max(0, mid - 15);
        hi = Math.min(100, lo + 30);
        lo = Math.max(0, hi - 30);
      }
    }

    const innerW = Math.max(1, width - CHART_PAD_X * 2);
    const innerH = CHART_H - CHART_PAD_TOP - CHART_PAD_BOTTOM;
    const step = count > 1 ? innerW / (count - 1) : 0;

    const points = weeklyScores.map((entry, i) => ({
      key: entry.date,
      day: entry.day,
      x: CHART_PAD_X + i * step,
      y:
        entry.score === null
          ? null
          : CHART_PAD_TOP + (1 - (entry.score - lo) / (hi - lo)) * innerH,
    }));

    const groups: { x: number; y: number }[][] = [];
    let current: { x: number; y: number }[] = [];
    points.forEach((p) => {
      if (p.y === null) {
        if (current.length) groups.push(current);
        current = [];
      } else {
        current.push({ x: p.x, y: p.y });
      }
    });
    if (current.length) groups.push(current);

    return { pts: points, runs: groups };
  }, [weeklyScores, width, count]);

  return (
    <View
      style={styles.weekChart}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <Svg width={width} height={CHART_H}>
          <Line
            x1={0}
            y1={baseY}
            x2={width}
            y2={baseY}
            stroke={tokens.borderMuted}
            strokeWidth={1}
            opacity={0.45}
          />
          <Line
            x1={0}
            y1={CHART_PAD_TOP - 4}
            x2={width}
            y2={CHART_PAD_TOP - 4}
            stroke={tokens.borderMuted}
            strokeWidth={1}
            opacity={0.18}
          />

          {/* Soft fill under each run of recorded days */}
          {runs.map((run, i) =>
            run.length > 1 ? (
              <Path
                key={`area-${i}`}
                d={`M${run[0].x} ${baseY} ${run
                  .map((p) => `L${p.x} ${p.y}`)
                  .join(' ')} L${run[run.length - 1].x} ${baseY} Z`}
                fill={tokens.action}
                opacity={0.13}
              />
            ) : null,
          )}

          {runs.map((run, i) =>
            run.length > 1 ? (
              <Path
                key={`line-${i}`}
                d={run.map((p, j) => `${j === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ')}
                stroke={tokens.action}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ) : null,
          )}

          {pts.map((p, i) => {
            const isToday = i === count - 1;
            if (p.y === null) {
              // No record that day: a quiet marker on the baseline.
              return (
                <Circle
                  key={p.key}
                  cx={p.x}
                  cy={baseY}
                  r={2}
                  fill={tokens.borderMuted}
                  opacity={0.5}
                />
              );
            }
            return (
              <React.Fragment key={p.key}>
                {isToday && (
                  <Circle cx={p.x} cy={p.y} r={9} fill={tokens.highlight} opacity={0.2} />
                )}
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={isToday ? 5 : 3.5}
                  fill={isToday ? tokens.highlight : tokens.action}
                />
              </React.Fragment>
            );
          })}
        </Svg>
      )}

      {/* Labels use the same x positions as the dots, so they always line up */}
      <View style={{ height: 14, marginTop: 2 }}>
        {pts.map((p, i) => (
          <Text
            key={p.key}
            style={[
              styles.weekDayText,
              {
                position: 'absolute',
                left: p.x - 12,
                width: 24,
                textAlign: 'center',
              },
              i === count - 1 && { color: tokens.textPrimary },
            ]}
          >
            {p.day}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const {
    tokens,
    seasonalTheme,
    seasonalConfig,
  } = useTheme();
  const styles = useMemo(() => createStyles(tokens), [tokens]);
  const local = useMemo(() => createLocalStyles(tokens), [tokens]);

  const [isProfileModalVisible, setIsProfileModalVisible] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const identity = {
    name: profile?.name ?? 'You',
    userId: 'usr_4f2a9c1e8b3d',
  };

  useEffect(() => {
    let cancelled = false;
    const loadProfile = async () => {
      const savedProfile = await getUserProfile();
      if (!cancelled) {
        setProfile(savedProfile);
      }
    };
    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const [mode, setMode] = useState<HomeMode>('home');
  const [mascotInteraction, setMascotInteraction] = useState<MascotInteraction | null>(null);
  const [interactionId, setInteractionId] = useState(0);
  const [homeItems, setHomeItems] = useState(INITIAL_HOME_ITEMS);
  const [workItems, setWorkItems] = useState(INITIAL_WORK_ITEMS);

  const [isStorageHydrated, setIsStorageHydrated] = useState(false);
  const [currentDay, setCurrentDay] = useState<DailyRecord | null>(null);
  const [dailyRecords, setDailyRecords] = useState<DailyRecord[]>([]);
  const [loginStreak, setLoginStreak] = useState<LoginStreak | null>(null);
  const [streakCelebrating, setStreakCelebrating] = useState(false);
  const [celebrationActive, setCelebrationActive] = useState(false);
  const [celebrationId, setCelebrationId] = useState(0);
  const [celebrationDuration, setCelebrationDuration] = useState(5000);
  const triggerCelebration = useCallback(() => {
    setCelebrationId((current) => current + 1);
    setCelebrationActive(true);
  }, []);

  // The ambient seasonal easter egg only animates while the app is in the foreground.
  const [appIsActive, setAppIsActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setAppIsActive(nextState === 'active');
    });
    return () => subscription.remove();
  }, []);

  // Mode switch: the pill glides across and the content below fades in.
  const [toggleWidth, setToggleWidth] = useState(0);
  const slide = useRef(new Animated.Value(mode === 'home' ? 0 : 1)).current;
  const fade = useRef(new Animated.Value(1)).current;
  // Track inner width = layout width - 2 (border) - 10 (5px gaps), split in two.
  const pillWidth = Math.max(0, (toggleWidth - 12) / 2);

  useEffect(() => {
    Animated.timing(slide, {
      toValue: mode === 'home' ? 0 : 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [mode, slide, fade]);

  useEffect(() => {
    if (!celebrationActive) return;

    const timer = setTimeout(() => {
      setCelebrationActive(false);
    }, Math.max(5000, celebrationDuration));

    return () => clearTimeout(timer);
  }, [celebrationActive, celebrationId, celebrationDuration]);

  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      const [dayRecord, storedMode] = await Promise.all([
        initializeCurrentDay(),
        getStorageItem<HomeMode>(STORAGE_KEYS.homeMode),
      ]);

      if (cancelled) return;

      const history = await getDailyHistory();
      if (cancelled) return;

      setCurrentDay(dayRecord);
      setDailyRecords(history);
      setHomeItems(dayRecord.homeItems);
      setWorkItems(dayRecord.workItems);

      if (storedMode === 'home' || storedMode === 'work') {
        setMode(storedMode);
      }

      setIsStorageHydrated(true);
    };

    void hydrate();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isStorageHydrated || !currentDay) return;

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;

      const handleResume = async () => {
        const nextDay = await ensureCurrentDay(currentDay);

        if (nextDay.date === currentDay.date) {
          const history = await getDailyHistory();
          setDailyRecords(history);
          return;
        }

        const history = await getDailyHistory();
        setCurrentDay(nextDay);
        setDailyRecords(history);
        setHomeItems(nextDay.homeItems);
        setWorkItems(nextDay.workItems);
      };

      void handleResume();
    });

    return () => subscription.remove();
  }, [currentDay, isStorageHydrated]);

  useEffect(() => {
    if (!isStorageHydrated) return;
    void setStorageItem(STORAGE_KEYS.homeMode, mode);
  }, [mode, isStorageHydrated]);

  const [homeEncouragement] = useState(() => getDailyQuote(homeQuotes as string[]));

  const items = mode === 'home' ? homeItems : workItems;
  const completedCount = items.filter((item) => item.completed).length;
  const completionRatio = items.length > 0 ? completedCount / items.length : 0;
  const homeDone = homeItems.filter((item) => item.completed).length;
  const workDone = workItems.filter((item) => item.completed).length;

  const homeScore = useMemo(() => computeDomainScore(homeItems), [homeItems]);
  const workScore = useMemo(() => computeDomainScore(workItems), [workItems]);
  const score = useMemo(
    () => computeCompositeScore(homeScore, workScore),
    [homeScore, workScore],
  );

  const streakStats: StreakStats = useMemo(
    () => calculateStreakStats(dailyRecords),
    [dailyRecords],
  );

  const weeklyScores: WeeklyScore[] = useMemo(
    () => getWeeklyScores(dailyRecords, getLocalDateKey()),
    [dailyRecords],
  );

  const weeklyAverage = useMemo(() => {
    const recordedScores = weeklyScores
      .map((entry) => entry.score)
      .filter((entry): entry is number => entry !== null);

    if (recordedScores.length === 0) return null;

    return Math.round(
      recordedScores.reduce((sum, value) => sum + value, 0) / recordedScores.length,
    );
  }, [weeklyScores]);


  useEffect(() => {
    if (!isStorageHydrated) return;

    const persistCurrentDay = async () => {
      const day = await initializeCurrentDay();

      const hasCompletedAnyTask =
        homeItems.some((item) => item.completed) ||
        workItems.some((item) => item.completed);

      const updatedDay = await updateCurrentDay({
        ...day,
        homeItems,
        workItems,
        homeScore,
        workScore,
        compositeScore: score,

        // A day is earned as soon as at least one task is checked.
        // Keep the timestamp once earned, even if the task is unchecked later.
        completedAt:
          day.completedAt ??
          (hasCompletedAnyTask ? new Date().toISOString() : null),
      });

      setCurrentDay(updatedDay);

      const history = await getDailyHistory();
      setDailyRecords(history);
    };

    void persistCurrentDay();
  }, [homeItems, workItems, homeScore, workScore, score, isStorageHydrated]);

  // Load login streak
  useEffect(() => {
    let cancelled = false;

    const loadLoginStreak = async () => {
      try {
        const result = await consumeLoginStreakCelebration();

        if (cancelled) return;

        setLoginStreak(result.streak);
        setStreakCelebrating(result.celebrate);
      } catch (error) {
        console.error('[Home] Failed to load login streak:', error);
      }
    };

    void loadLoginStreak();

    return () => {
      cancelled = true;
    };
  }, []);

  // Stop celebration after 2.5 seconds
  useEffect(() => {
    if (!streakCelebrating) return;

    const timer = setTimeout(() => {
      setStreakCelebrating(false);
    }, 2500);

    return () => clearTimeout(timer);
  }, [streakCelebrating]);

  const triggerMascot = (interaction: MascotInteraction) => {
    setMascotInteraction(interaction);
    setInteractionId((current) => current + 1);
  };

  const toggleItem = (id: string) => {
    const currentItems = mode === 'home' ? homeItems : workItems;
    const item = currentItems.find((entry) => entry.id === id);
    if (!item) return;

    const nextCompleted = !item.completed;

    const nextItems = currentItems.map((entry) =>
      entry.id === id
        ? { ...entry, completed: nextCompleted }
        : entry,
    );

    const nextHomeItems =
      mode === 'home' ? nextItems : homeItems;

    const nextWorkItems =
      mode === 'work' ? nextItems : workItems;

    const nextScore = computeCompositeScore(
      computeDomainScore(nextHomeItems),
      computeDomainScore(nextWorkItems),
    );

    const firstCompletionToday =
      nextCompleted &&
      !currentDay?.completedAt &&
      !homeItems.some((entry) => entry.completed) &&
      !workItems.some((entry) => entry.completed);

    const reachedPerfectScore =
      nextCompleted &&
      score < 100 &&
      nextScore === 100;

    if (mode === 'home') {
      setHomeItems(nextItems);
    } else {
      setWorkItems(nextItems);
    }

    if (firstCompletionToday || reachedPerfectScore) {
      triggerCelebration();
    }

    triggerMascot(
      nextCompleted ? 'task-completed' : 'task-uncompleted',
    );
  };

  const removeItem = (id: string) => {
    const currentItems = mode === 'home' ? homeItems : workItems;
    const item = currentItems.find((entry) => entry.id === id);
    if (!item) return;

    Alert.alert(
      'Remove task?',
      `Remove "${item.title}" from today's checklist?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            if (mode === 'home') {
              setHomeItems((current) => current.filter((entry) => entry.id !== id));
            } else {
              setWorkItems((current) => current.filter((entry) => entry.id !== id));
            }
            triggerMascot('task-uncompleted');
          },
        },
      ],
    );
  };

  const [isAddModalVisible, setIsAddModalVisible] = useState(false);

  const openAddModal = useCallback(() => {
    setIsAddModalVisible(true);
  }, []);

  const handleAddItem = (newItem: ChecklistItem) => {
    if (mode === 'home') {
      setHomeItems((current) => [...current, newItem]);
    } else {
      setWorkItems((current) => [...current, newItem]);
    }
    setIsAddModalVisible(false);
  };

  const compareCards = [
    {
      key: 'home' as const,
      label: 'HOME',
      value: homeScore,
      done: homeDone,
      total: homeItems.length,
      noun: 'personal',
      color: tokens.action,
    },
    {
      key: 'work' as const,
      label: 'WORK',
      value: workScore,
      done: workDone,
      total: workItems.length,
      noun: 'work',
      color: tokens.highlight,
    },
  ];

  const hasSeasonalEffect =
    seasonalTheme !== 'none' && seasonalConfig.particle !== 'none';

  return (
    <SafeAreaView style={styles.safeArea}>
      <HomePixelBackdrop surfaceColor={tokens.surface} />

      {/* Easter egg: a few faint seasonal particles drift in and out on their own.
          No label, no toggle; people find it by chance. Sits behind all content. */}
      {hasSeasonalEffect && !celebrationActive && (
        <SeasonalParticleLayer
          kind={seasonalConfig.particle}
          colors={seasonalConfig.particleColors}
          active={appIsActive}
          density={0.4}
          subtle
        />
      )}

      {/* Celebration burst (first task of the day / perfect score) */}
      {celebrationActive && hasSeasonalEffect && (
        <SeasonalParticleLayer
          key={celebrationId}
          kind={seasonalConfig.particle}
          colors={seasonalConfig.particleColors}
          active
          density={2.5}
        />
      )}

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ---------------- 1. HEADER ---------------- */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>
              {mode === 'home' ? 'HOME' : 'WORK'}
            </Text>

            <Text style={styles.title}>
              {mode === 'home'
                ? `Hey, ${profile?.name ?? 'friend'}`
                : "How's work going?"}
            </Text>

            <Text style={local.subtitle}>
              {mode === 'home'
                ? 'Your day, one step at a time.'
                : 'Move the important things forward.'}
            </Text>
          </View>

          <View style={local.headerRight}>
            <View style={local.streakClayLip}>
              <View style={local.streakClayFace}>
                <Flame
                  size={15}
                  strokeWidth={2.3}
                  color={streakCelebrating ? '#F5C542' : tokens.celebrate}
                />

                <Text style={[styles.progress, local.streakChipText]}>
                  {loginStreak?.currentStreak ?? 0}d
                </Text>

                {streakCelebrating && (
                  <ChevronUp
                    size={14}
                    strokeWidth={2.8}
                    color="#F5C542"
                  />
                )}
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${profile?.name ?? 'your'} profile`}
              onPress={() => setIsProfileModalVisible(true)}
              style={({ pressed }) => [
                styles.profileButton,
                local.solidProfileBtn,
                pressed && local.clayPressed,
              ]}
            >
              <BlobatarAvatar
                name={profile?.avatarSeed ?? 'Aloha'}
                size={36}
              />
            </Pressable>
          </View>
        </View>

        {/* ---------------- 2. MODE SWITCHER ---------------- */}
        <View
          style={[styles.modeToggleTrack, local.solidToggleWell]}
          onLayout={(event) => setToggleWidth(event.nativeEvent.layout.width)}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.modeToggleActivePill,
              local.solidToggleThumb,
              {
                width: toggleWidth > 0 ? pillWidth : '50%',
                transform: [
                  {
                    translateX: slide.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, pillWidth],
                    }),
                  },
                ],
              },
            ]}
          >
            <View pointerEvents="none" style={local.toggleSheen} />
          </Animated.View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: mode === 'home' }}
            onPress={() => setMode('home')}
            style={styles.modeOptionHit}
          >
            <Text style={mode === 'home' ? styles.modeTextActive : styles.modeText}>
              HOME
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: mode === 'work' }}
            onPress={() => setMode('work')}
            style={styles.modeOptionHit}
          >
            <Text style={mode === 'work' ? styles.modeTextActive : styles.modeText}>
              WORK
            </Text>
          </Pressable>
        </View>

        {/* ---------------- 3. HERO GAUGE + COMPARISON CARDS ---------------- */}
        <View style={styles.hero}>
          <View style={styles.scoreGauge}>
            <DashedScoreGauge score={score} size={272} tokens={tokens} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mascot"
              accessibilityHint="Tap for a playful reaction"
              onPress={() => triggerMascot('tap')}
              style={styles.avatarInsideGauge}
            >
              {profile ? (
                <BlobatarCompanion
                  name={profile.avatarSeed}
                  score={score}
                  size={140}
                />
              ) : (
                <MascotAvatar
                  size={140}
                  score={score}
                  mode={mode}
                  interaction={mascotInteraction}
                  interactionId={interactionId}
                />
              )}
            </Pressable>
          </View>

          <View style={local.splitPillsRow}>
            {compareCards.map((card) => {
              const isActive = mode === card.key;
              return (
                <Pressable
                  key={card.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`${card.label} score ${card.value} out of 100`}
                  onPress={() => setMode(card.key)}
                  style={({ pressed }) => [
                    local.splitClayLip,
                    isActive && local.splitClayLipActive,
                    pressed && local.clayPressed,
                  ]}
                >
                  <View
                    style={[
                      local.splitClayFace,
                      isActive && local.splitClayFaceActive,
                    ]}
                  >
                    <View style={local.splitPillTop}>
                      <Text style={styles.scoreBreakdownLabel}>{card.label}</Text>
                      {isActive && (
                        <View
                          style={[local.activeDot, { backgroundColor: card.color }]}
                        />
                      )}
                    </View>

                    <View style={local.scoreLine}>
                      <Text style={local.splitPillNumber}>{card.value}</Text>
                      <Text style={local.splitPillOutOf}> / 100</Text>
                    </View>

                    <View style={local.miniMeterTrack}>
                      <View
                        style={[
                          local.miniMeterFill,
                          {
                            width: `${Math.min(100, Math.max(6, card.value))}%`,
                            backgroundColor: card.color,
                          },
                        ]}
                      />
                    </View>

                    <Text style={local.splitCaption} numberOfLines={1}>
                      {card.done} of {card.total} {card.noun} tasks
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Everything below re-enters with a soft fade whenever the mode changes */}
        <Animated.View
          style={{
            opacity: fade,
            transform: [
              {
                translateY: fade.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          }}
        >
          {/* ---------------- 4. CONTEXT NOTE / FOCUS ---------------- */}
          {mode === 'home' ? (
            <View style={styles.quoteFeature}>
              <View style={[styles.quoteTab, local.solidQuoteTab]}>
                <Sparkles
                  size={13}
                  strokeWidth={2.2}
                  color={tokens.textPrimary}
                />
                <Text style={styles.quoteTabText}>DAILY NOTE</Text>
              </View>

              <View style={local.solidClayLipCard}>
                <View style={[styles.quoteSurface, local.solidClayFaceCard]}>
                  <Text style={styles.quoteText}>{homeEncouragement}</Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={local.solidClayLipCard}>
              <View style={[styles.contextCard, local.solidClayFaceCard]}>
                <View style={local.solidContextIconBadge}>
                  <Target
                    size={18}
                    strokeWidth={2.2}
                    color={tokens.textPrimary}
                  />
                </View>

                <View style={styles.contextBody}>
                  <Text style={styles.contextEyebrow}>TODAY'S FOCUS</Text>
                  <Text style={[styles.contextTitle, local.contextWrap]}>
                    Keep the important things moving.
                  </Text>
                  <Text style={[styles.contextSubtitle, local.contextWrap]}>
                    Your work checklist stays separate from personal upkeep.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* ---------------- 5. CHECKLIST HEADER ---------------- */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>TODAY</Text>
              <Text style={styles.sectionTitle}>
                {mode === 'home' ? 'Your checklist' : 'Work checklist'}
              </Text>
            </View>

            <View style={local.checklistRight}>
              <View style={local.progressPill}>
                <Text style={styles.progress}>
                  {completedCount} of {items.length} completed
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add task"
                onPress={openAddModal}
                style={({ pressed }) => [
                  local.inlineAddLip,
                  pressed && local.clayPressed,
                ]}
              >
                <View style={local.inlineAddFace}>
                  <Plus size={17} strokeWidth={2.5} color={tokens.textPrimary} />
                </View>
              </Pressable>
            </View>
          </View>

          <View style={local.progressBarWell}>
            <View
              style={[
                local.progressBarFill,
                {
                  width: `${Math.round(completionRatio * 100)}%`,
                  backgroundColor:
                    completionRatio === 1 ? tokens.celebrate : tokens.action,
                },
              ]}
            />
          </View>

          {/* ---------------- 6. CHECKLIST ITEMS ---------------- */}
          <View style={styles.checklist}>
            {items.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.completed }}
                onPress={() => toggleItem(item.id)}
                style={({ pressed }) => [
                  styles.checkItem,
                  local.solidCheckItem,
                  item.completed && local.completedItem,
                  pressed && local.clayPressed,
                ]}
              >
                <View
                  style={[
                    styles.checkbox,
                    item.completed && styles.checkboxCompleted,
                  ]}
                >
                  {item.completed && (
                    <Check
                      size={14}
                      strokeWidth={2.6}
                      color={tokens.textPrimary}
                    />
                  )}
                </View>

                <View style={styles.checkCopy}>
                  <Text
                    style={[
                      styles.checkTitle,
                      item.completed && styles.checkTitleCompleted,
                    ]}
                  >
                    {item.title}
                  </Text>

                  <View style={styles.checkMetaRow}>
                    <WeightDots weight={item.weight} />
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.title}`}
                  accessibilityHint="Remove this task from today's checklist"
                  onPress={() => removeItem(item.id)}
                  hitSlop={8}
                  style={({ pressed }) => [
                    {
                      minWidth: 44,
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginLeft: 6,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Trash2 size={17} strokeWidth={2} color={tokens.notify} />
                </Pressable>
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={openAddModal}
            style={({ pressed }) => [
              styles.addItem,
              local.solidAddBtn,
              pressed && local.clayPressed,
            ]}
          >
            <Plus size={18} strokeWidth={2} color={tokens.highlight} />
            <Text style={styles.addItemText}>Add to today</Text>
          </Pressable>
        </Animated.View>

        {/* ---------------- 7. BOTTOM STATS ---------------- */}
        <View style={styles.bottomStats}>
          <View style={[styles.statCard, local.solidStatCard, local.statCardSpread]}>
            <View style={styles.statLabelRow}>
              <Text style={styles.statLabel}>CHECKLIST STREAK</Text>
              <TrendingUp size={15} strokeWidth={2} color={tokens.action} />
            </View>

            <View style={styles.statValueRow}>
              <Flame size={19} strokeWidth={2} color={tokens.celebrate} />
              <Text style={styles.statValue}>
                {streakStats.currentStreak}{' '}
                {streakStats.currentStreak === 1 ? 'day' : 'days'}
              </Text>
            </View>

            <Text style={styles.statMeta}>Keep it going</Text>
          </View>

          <View style={[styles.statCard, local.solidStatCard]}>
            <View style={styles.weekHeader}>
              <Text style={styles.statLabel}>THIS WEEK</Text>
              <Text style={styles.weekAverage}>
                {weeklyAverage === null ? '—' : weeklyAverage} avg
              </Text>
            </View>

            <WeekChart weeklyScores={weeklyScores} tokens={tokens} styles={styles} />
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <AddTaskModal
        visible={isAddModalVisible}
        mode={mode}
        onClose={() => setIsAddModalVisible(false)}
        onAdd={handleAddItem}
      />
      <ProfileModal
        visible={isProfileModalVisible}
        onClose={() => setIsProfileModalVisible(false)}
        name={identity.name}
        userId={identity.userId}
        avatarSeed={profile?.avatarSeed ?? identity.name}
      />
    </SafeAreaView>
  );
}

const createLocalStyles = (tokens: any) => {
  const surfaceTopRim = adjustColor(tokens.surface, 8);
  const surfaceBottomLip = adjustColor(tokens.surface, -8);
  const surfaceWell = adjustColor(tokens.surface, -5);
  const actionTopRim = adjustColor(tokens.action, 10);
  const actionBottomLip = adjustColor(tokens.action, -12);

  return StyleSheet.create({
    clayPressed: {
      transform: [{ translateY: 1.5 }],
    },

    subtitle: {
      color: tokens.highlight,
      fontFamily: fonts.medium,
      fontSize: 12.5,
      marginTop: 3,
    },

    gaugeScoreWrap: {
      position: 'absolute',
      bottom: 34,
      alignItems: 'center',
    },

    scoreLine: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginBottom: 8,
    },
    splitPillOutOf: {
      color: tokens.borderMuted,
      fontFamily: fonts.medium,
      fontSize: 11.5,
    },
    splitCaption: {
      color: tokens.highlight,
      fontFamily: fonts.medium,
      fontSize: 10.5,
      marginTop: 8,
      opacity: 0.9,
    },
    activeDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },

    // Lets long focus titles and subtitles wrap instead of clipping.
    contextWrap: {
      flexShrink: 1,
    },
    toggleSheen: {
      position: 'absolute',
      top: 3,
      left: 16,
      right: 16,
      height: 2,
      borderRadius: 1,
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    statCardSpread: {
      justifyContent: 'space-between',
    },

    completedItem: {
      opacity: 0.62,
    },

    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    streakClayLip: {
      borderRadius: 18,
      backgroundColor: surfaceBottomLip,
      paddingBottom: 2.5,
    },
    streakClayFace: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 17,
      backgroundColor: tokens.surface,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
    },
    streakChipText: {
      color: tokens.textPrimary,
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    solidProfileBtn: {
      backgroundColor: tokens.surface,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3,
      borderBottomColor: surfaceBottomLip,
    },

    solidToggleWell: {
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopWidth: 2,
      borderTopColor: surfaceBottomLip,
    },
    solidToggleThumb: {
      backgroundColor: tokens.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      borderBottomWidth: 3,
      borderBottomColor: actionBottomLip,
    },

    splitPillsRow: {
      flexDirection: 'row',
      gap: 12,
      width: '100%',
      marginTop: 16,
    },
    splitClayLip: {
      flex: 1,
      borderRadius: 17,
      backgroundColor: surfaceBottomLip,
      paddingBottom: 3,
      opacity: 0.82,
    },
    splitClayLipActive: {
      opacity: 1,
      backgroundColor: actionBottomLip,
    },
    splitClayFace: {
      borderRadius: 16,
      backgroundColor: tokens.surface,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
    },
    splitClayFaceActive: {
      borderColor: tokens.action,
      borderTopColor: actionTopRim,
    },
    splitPillTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    splitPillNumber: {
      color: tokens.textPrimary,
      fontFamily: fonts.bold,
      fontSize: 22,
    },
    miniMeterTrack: {
      height: 5,
      borderRadius: 2.5,
      backgroundColor: surfaceWell,
      borderTopWidth: 1,
      borderTopColor: surfaceBottomLip,
      overflow: 'hidden',
    },
    miniMeterFill: {
      height: '100%',
      borderRadius: 2.5,
    },

    solidClayCard: {
      backgroundColor: tokens.surface,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },
    solidQuoteTab: {
      backgroundColor: tokens.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
    },
    solidClayLipCard: {
      borderRadius: 20,
      backgroundColor: surfaceBottomLip,
      paddingBottom: 3.5,
    },
    solidClayFaceCard: {
      backgroundColor: tokens.surface,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
    },
    solidContextIconBadge: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: tokens.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: actionBottomLip,
      alignItems: 'center',
      justifyContent: 'center',
    },

    checklistRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    progressPill: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 12,
      backgroundColor: tokens.surface,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },
    inlineAddLip: {
      borderRadius: 16,
      backgroundColor: actionBottomLip,
      paddingBottom: 2.5,
    },
    inlineAddFace: {
      width: 32,
      height: 32,
      borderRadius: 15,
      backgroundColor: tokens.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressBarWell: {
      height: 4,
      borderRadius: 2,
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopWidth: 1.5,
      borderTopColor: surfaceBottomLip,
      marginBottom: 14,
      overflow: 'hidden',
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 2,
    },

    solidCheckItem: {
      backgroundColor: tokens.surface,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },
    solidAddBtn: {
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3,
      borderBottomColor: surfaceBottomLip,
    },
    solidStatCard: {
      backgroundColor: tokens.surface,
      borderWidth: 1,
      borderColor: tokens.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },
  });
};
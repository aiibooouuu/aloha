import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BookOpen,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Circle,
  PenLine,
  Plus,
  X,
} from 'lucide-react-native';
import Svg, { Defs, Path, Pattern, Rect, SvgUri } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/theme-context';
import { ThemeTokens, fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';
import { getDailyHistory, getLocalDateKey } from '@/storage/storage';
import {
  getDiaryEntries,
  getDiaryEntryForDate,
  type DiaryEntry,
  type DiaryMood,
} from '@/storage/diary';
import type { DailyRecord } from '@/types/home';
import { useRouter } from 'expo-router';
import { MOODS, getBlobatarUri } from '@/app/diary';

type CalendarDay = {
  date: string;
  day: number;
  weekday: string;
  isCurrentMonth: boolean;
  today: boolean;
  hasItems: boolean;
  isCompleted: boolean;
  moodConfig?: (typeof MOODS)[number];
};

/* -------------------------------------------------------------------------- */
/*  Subtle Pixelated Background Texture (Matches Home & Friends Screens)      */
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

function PlanPixelBackdrop({ surfaceColor }: { surfaceColor: string }) {
  const ringTone = adjustColor(surfaceColor, 8);
  const dotTone = adjustColor(surfaceColor, 4);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="planPixelPattern"
            width={BG_TILE}
            height={BG_TILE}
            patternUnits="userSpaceOnUse"
          >
            <Path d={BG_RINGS_D} fill={ringTone} opacity={0.25} />
            <Path d={BG_DOTS_D} fill={dotTone} opacity={0.2} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#planPixelPattern)" />
      </Svg>
    </View>
  );
}

function formatMonth(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function getDateKey(date: Date): string {
  return getLocalDateKey(date);
}

function getMonthGrid(
  monthDate: Date,
  records: DailyRecord[],
  diaryEntries: DiaryEntry[],
): CalendarDay[] {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const todayKey = getDateKey(new Date());

  const recordMap = new Map(records.map((record) => [record.date, record]));
  const moodMap = new Map(
    diaryEntries
      .filter((e) => e.mood)
      .map((e) => [e.date, MOODS.find((m) => m.value === e.mood)]),
  );

  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
  const days: CalendarDay[] = [];

  for (let index = 0; index < totalCells; index += 1) {
    const dayOffset = index - mondayOffset;
    const date = new Date(year, month, 1 + dayOffset);
    const dateKey = getDateKey(date);
    const record = recordMap.get(dateKey);
    const moodConfig = moodMap.get(dateKey);

    days.push({
      date: dateKey,
      day: date.getDate(),
      weekday: date.toLocaleDateString('en-US', {
        weekday: 'short',
      }),
      isCurrentMonth: date.getMonth() === month,
      today: dateKey === todayKey,
      hasItems:
        record !== undefined &&
        (record.homeItems.length > 0 || record.workItems.length > 0),
      isCompleted:
        record?.completedAt !== null && record?.completedAt !== undefined,
      moodConfig,
    });
  }

  return days;
}

function getCompletedCount(record: DailyRecord | null): number {
  if (!record) return 0;

  return [...record.homeItems, ...record.workItems].filter(
    (item) => item.completed,
  ).length;
}

export default function PlanScreen() {
  const { tokens } = useTheme();
  const router = useRouter();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);

  const today = useMemo(() => new Date(), []);
  const todayKey = getDateKey(today);

  const [displayMonth, setDisplayMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [dailyRecords, setDailyRecords] = useState<DailyRecord[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [selectedDiaryEntry, setSelectedDiaryEntry] =
    useState<DiaryEntry | null>(null);

  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);

  const loadHistory = useCallback(async () => {
    const [records, entries] = await Promise.all([
      getDailyHistory(),
      getDiaryEntries(),
    ]);
    setDailyRecords(records);
    setDiaryEntries(entries);
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    let isActive = true;

    const loadSelectedDiaryEntry = async () => {
      try {
        const entry = await getDiaryEntryForDate(selectedDate);
        if (isActive) setSelectedDiaryEntry(entry);
      } catch {
        if (isActive) setSelectedDiaryEntry(null);
      }
    };

    void loadSelectedDiaryEntry();

    return () => {
      isActive = false;
    };
  }, [selectedDate]);

  const calendarDays = useMemo(
    () => getMonthGrid(displayMonth, dailyRecords, diaryEntries),
    [displayMonth, dailyRecords, diaryEntries],
  );

  const selectedRecord = useMemo(
    () => dailyRecords.find((record) => record.date === selectedDate) ?? null,
    [dailyRecords, selectedDate],
  );

  const selectedDateObject = useMemo(() => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    return new Date(year, month - 1, day);
  }, [selectedDate]);

  const isToday = selectedDate === todayKey;
  const isFuture = selectedDate > todayKey;

  const completedCount = getCompletedCount(selectedRecord);
  const totalCount = selectedRecord
    ? selectedRecord.homeItems.length + selectedRecord.workItems.length
    : 0;

  const handlePreviousMonth = () => {
    setDisplayMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() - 1, 1),
    );
  };

  const handleNextMonth = () => {
    setDisplayMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + 1, 1),
    );
  };

  const handleSelectDay = (day: CalendarDay) => {
    if (!day.isCurrentMonth) return;
    setSelectedDate(day.date);
  };

  const handleAdd = () => {
    setIsAddMenuOpen(true);
  };

  const handleNewEntry = () => {
    setIsAddMenuOpen(false);

    router.push({
      pathname: '/diary',
      params: {
        date: selectedDate,
      },
    });
  };

  const handleEditDiaryEntry = () => {
    if (!selectedDiaryEntry) return;

    router.push({
      pathname: '/diary',
      params: { id: selectedDiaryEntry.id, date: selectedDate },
    });
  };

  const handleExistingEntries = () => {
    setIsAddMenuOpen(false);
    router.push('/diary-list');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <PlanPixelBackdrop surfaceColor={tokens.surface} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ---------------- 1. HEADER ---------------- */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ORGANIZE</Text>
            <Text style={styles.title}>Calendar</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Schedule something"
            onPress={handleAdd}
            style={({ pressed }) => [
              styles.addButton,
              pressed && styles.clayPressed,
            ]}
          >
            <Plus size={22} strokeWidth={2.5} color={tokens.textPrimary} />
          </Pressable>
        </View>

        {/* ---------------- 2. MONTH BAR & CONTROLS ---------------- */}
        <View style={styles.monthHeader}>
          <View>
            <Text style={styles.month}>{formatMonth(displayMonth)}</Text>
            <Text style={styles.monthHint}>Plan ahead. Look back.</Text>
          </View>

          <View style={styles.monthControls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={handlePreviousMonth}
              style={({ pressed }) => [
                styles.monthButton,
                pressed && styles.clayPressed,
              ]}
            >
              <ChevronLeft
                size={20}
                strokeWidth={2.2}
                color={tokens.highlight}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={handleNextMonth}
              style={({ pressed }) => [
                styles.monthButton,
                pressed && styles.clayPressed,
              ]}
            >
              <ChevronRight
                size={20}
                strokeWidth={2.2}
                color={tokens.highlight}
              />
            </Pressable>
          </View>
        </View>

        {/* ---------------- 3. SOLID CLAY CALENDAR CARD (WITH MOOD AVATARS) ---------------- */}
        <View style={styles.calendarCard}>
          <View style={styles.weekHeader}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
              <Text key={`${day}-${index}`} style={styles.weekLabel}>
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarDays.map((day) => {
              const isSelected = day.date === selectedDate;

              return (
                <Pressable
                  key={day.date}
                  accessibilityRole="button"
                  accessibilityLabel={`${day.weekday} ${day.day}`}
                  disabled={!day.isCurrentMonth}
                  onPress={() => handleSelectDay(day)}
                  style={({ pressed }) => [
                    styles.calendarCell,
                    !day.isCurrentMonth && styles.calendarCellOutside,
                    day.today && !isSelected && styles.calendarCellToday,
                    isSelected && styles.calendarCellSelected,
                    pressed && styles.calendarCellPressed,
                  ]}
                >
                  {/* If user logged a mood on this day, show the Blobatar face! */}
                  {day.moodConfig ? (
                    <View style={styles.calendarMoodContainer}>
                      <Text
                        style={[
                          styles.calendarCornerNumber,
                          isSelected && styles.calendarCornerNumberSelected,
                        ]}
                      >
                        {day.day}
                      </Text>
                      <SvgUri
                        uri={getBlobatarUri(day.moodConfig)}
                        width={28}
                        height={28}
                      />
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.calendarNumber,
                        !day.isCurrentMonth && styles.calendarNumberOutside,
                        isSelected && styles.calendarNumberSelected,
                      ]}
                    >
                      {day.day}
                    </Text>
                  )}

                  {day.today && !isSelected && !day.moodConfig && (
                    <View style={styles.todayIndicator} />
                  )}

                  {day.hasItems && !day.moodConfig && (
                    <View
                      style={[
                        styles.scheduledIndicator,
                        day.isCompleted && styles.completedIndicator,
                        isSelected && styles.indicatorOnSelected,
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ---------------- 4. SELECTED DATE HEADER ---------------- */}
        <View style={styles.dateHeader}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.dateEyebrow}>
              {isToday ? 'TODAY' : isFuture ? 'PLANNED DAY' : 'DAY SUMMARY'}
            </Text>

            <Text style={styles.dateTitle}>
              {selectedDateObject.toLocaleDateString('en-US', {
                weekday: 'long',
              })}
              {', '}
              {selectedDateObject.toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>

          {selectedRecord && (
            <View style={styles.progressPill}>
              <Text style={styles.progress}>
                {completedCount} / {totalCount}
              </Text>
            </View>
          )}
        </View>

        {/* ---------------- 5. DAILY SUMMARY OR FUTURE NOTICE ---------------- */}
        {isFuture ? (
          <View style={styles.readOnlyNotice}>
            <View style={styles.readOnlyIconBadge}>
              <Circle size={20} strokeWidth={2} color={tokens.highlight} />
            </View>

            <View style={styles.readOnlyCopy}>
              <Text style={styles.readOnlyTitle}>Planned day</Text>
              <Text style={styles.readOnlyBody}>
                Add scheduled tasks, events or habit sessions when the
                scheduling flow is connected.
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryMetricBlock}>
                <Text style={styles.summaryLabel}>DAILY SCORE</Text>
                <Text style={styles.summaryValue}>
                  {selectedRecord ? selectedRecord.compositeScore : '—'}
                </Text>
              </View>

              <View style={[styles.summaryMetricBlock, styles.summaryRight]}>
                <Text style={styles.summaryLabel}>COMPLETED</Text>
                <Text style={styles.summarySmallValue}>
                  {selectedRecord ? `${completedCount} / ${totalCount}` : '—'}
                </Text>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            <Text style={styles.summaryHint}>
              {isToday
                ? "Today's record updates automatically as you complete things in Home or Work."
                : selectedRecord
                ? 'This is a read-only record of what happened on this day.'
                : 'No saved record exists for this day yet.'}
            </Text>
          </View>
        )}

        {/* ---------------- 6. JOURNAL / DIARY SECTION ---------------- */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionEyebrow}>JOURNAL</Text>
            <Text style={styles.sectionTitle}>Diary entry</Text>
          </View>
        </View>

        {selectedDiaryEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open diary entry for editing"
            onPress={handleEditDiaryEntry}
            style={({ pressed }) => [
              styles.diaryCard,
              pressed && styles.clayPressed,
            ]}
          >
            <View style={styles.diaryCardHeader}>
              <Text style={styles.diaryEntryTitle} numberOfLines={2}>
                {selectedDiaryEntry.title.trim() || 'Untitled entry'}
              </Text>
              {selectedDiaryEntry.mood && (
                <View style={styles.moodPill}>
                  <Text style={styles.moodText}>
                    {selectedDiaryEntry.mood.charAt(0).toUpperCase() +
                      selectedDiaryEntry.mood.slice(1)}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.diaryEntryContent} numberOfLines={4}>
              {selectedDiaryEntry.content.trim() ||
                'No written reflection yet.'}
            </Text>
            <Text style={styles.diaryOpenHint}>Tap to view or edit</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a diary entry for this date"
            onPress={handleNewEntry}
            style={({ pressed }) => [
              styles.diaryEmptyCard,
              pressed && styles.clayPressed,
            ]}
          >
            <View style={styles.diaryEmptyCopy}>
              <Text style={styles.emptyRecordTitle}>No diary entry yet</Text>
              <Text style={styles.emptyRecordBody}>
                {isFuture
                  ? 'Add a diary entry for this day.'
                  : 'Capture a thought or reflect on how this day went.'}
              </Text>
            </View>
            <View style={styles.diaryPlusButton}>
              <Plus size={20} strokeWidth={2.4} color={tokens.action} />
            </View>
          </Pressable>
        )}

        {/* ---------------- 7. SCHEDULED / RECORD ITEMS SECTION ---------------- */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionEyebrow}>
              {isFuture ? 'PLANNED' : isToday ? 'SCHEDULED' : 'RECORD'}
            </Text>

            <Text style={styles.sectionTitle}>
              {isFuture
                ? 'Planned items'
                : isToday
                ? "Today's items"
                : 'Day summary'}
            </Text>
          </View>
        </View>

        {isFuture ? (
          <View style={styles.emptyRecord}>
            <Text style={styles.emptyRecordTitle}>Nothing scheduled</Text>
            <Text style={styles.emptyRecordBody}>
              Your journal entries for this day will appear here.
            </Text>
          </View>
        ) : selectedRecord ? (
          <View style={styles.emptyRecord}>
            <Text style={styles.emptyRecordTitle}>Record saved</Text>
            <Text style={styles.emptyRecordBody}>
              {completedCount} of {totalCount} checklist items were completed.
              Home score {selectedRecord.homeScore}, Work score{' '}
              {selectedRecord.workScore}.
            </Text>
          </View>
        ) : (
          <View style={styles.emptyRecord}>
            <Text style={styles.emptyRecordTitle}>Nothing recorded</Text>
            <Text style={styles.emptyRecordBody}>
              Your journal entries and daily progress will appear here.
            </Text>
          </View>
        )}

        {!isToday && isFuture && (
          <Pressable
            accessibilityRole="button"
            onPress={handleAdd}
            style={({ pressed }) => [
              styles.futureAction,
              pressed && styles.clayPressed,
            ]}
          >
            <View style={styles.futureActionIcon}>
              <CalendarPlus
                size={19}
                strokeWidth={2.2}
                color={tokens.action}
              />
            </View>

            <View style={styles.futureActionCopy}>
              <Text style={styles.futureActionTitle}>
                Add something to your day
              </Text>
              <Text style={styles.futureActionBody}>
                Task, event or planned habit session
              </Text>
            </View>

            <ChevronRight
              size={20}
              strokeWidth={2.2}
              color={tokens.borderMuted}
            />
          </Pressable>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* ---------------- 8. JOURNAL ACTION SHEET MODAL ---------------- */}
      <Modal
        visible={isAddMenuOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddMenuOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setIsAddMenuOpen(false)}
        >
          <Pressable
            style={styles.actionSheet}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.pullTabPill} />

            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalEyebrow}>JOURNAL</Text>
                <Text style={styles.modalTitle}>
                  What would you like to do?
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close journal options"
                onPress={() => setIsAddMenuOpen(false)}
                style={({ pressed }) => [
                  styles.modalCloseButton,
                  pressed && styles.clayPressed,
                ]}
              >
                <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.modalBody}>
              Look back on what you have written or start something new.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View existing journal entries"
              onPress={handleExistingEntries}
              style={({ pressed }) => [
                styles.actionOption,
                pressed && styles.clayPressed,
              ]}
            >
              <View style={styles.actionOptionIcon}>
                <BookOpen
                  size={21}
                  strokeWidth={2.1}
                  color={tokens.highlight}
                />
              </View>

              <View style={styles.actionOptionCopy}>
                <Text style={styles.actionOptionTitle}>Existing entries</Text>
                <Text style={styles.actionOptionSubtitle}>
                  Browse all your journal entries
                </Text>
              </View>

              <ChevronRight
                size={20}
                strokeWidth={2.2}
                color={tokens.borderMuted}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create a new journal entry"
              onPress={handleNewEntry}
              style={({ pressed }) => [
                styles.actionOption,
                pressed && styles.clayPressed,
              ]}
            >
              <View style={styles.actionOptionIcon}>
                <PenLine size={21} strokeWidth={2.1} color={tokens.action} />
              </View>

              <View style={styles.actionOptionCopy}>
                <Text style={styles.actionOptionTitle}>New journal entry</Text>
                <Text style={styles.actionOptionSubtitle}>
                  Write something about your day
                </Text>
              </View>

              <ChevronRight
                size={20}
                strokeWidth={2.2}
                color={tokens.borderMuted}
              />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(t: ThemeTokens) {
  /* Harmonized subtle clay borders matching Home & Friends screens */
  const surfaceTopRim = adjustColor(t.surface, 8);
  const surfaceBottomLip = adjustColor(t.surface, -8);
  const surfaceWell = adjustColor(t.surface, -5);
  const actionTopRim = adjustColor(t.action, 10);
  const actionBottomLip = adjustColor(t.action, -12);

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: t.bg },

    content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 120 },

    clayPressed: {
      transform: [{ translateY: 1.5 }],
    },

    pressed: { opacity: 0.75 },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    eyebrow: {
      color: t.highlight,
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1.6,
    },

    title: {
      color: t.textPrimary,
      fontSize: 28,
      fontFamily: fonts.bold,
      marginTop: 2,
    },

    addButton: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: actionBottomLip,
    },

    /* Month Controls */
    monthHeader: {
      marginTop: 22,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    month: {
      color: t.textPrimary,
      fontSize: 19,
      fontFamily: fonts.bold,
    },

    monthHint: {
      color: t.borderMuted,
      fontSize: 11.5,
      fontFamily: fonts.medium,
      marginTop: 2,
    },

    monthControls: { flexDirection: 'row', gap: 8 },

    monthButton: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    /* Solid Clay Calendar Card */
    calendarCard: {
      marginTop: 14,
      padding: 14,
      borderRadius: 22,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },

    weekHeader: {
      flexDirection: 'row',
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: surfaceWell,
    },

    weekLabel: {
      flex: 1,
      textAlign: 'center',
      color: t.borderMuted,
      fontSize: 10.5,
      fontFamily: fonts.bold,
    },

    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: 8,
    },

    calendarCell: {
      width: '14.2857%',
      height: 46,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      position: 'relative',
    },

    calendarCellOutside: { opacity: 0.3 },

    calendarCellToday: {
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    calendarCellSelected: {
      backgroundColor: t.action,
      borderWidth: 1,
      borderColor: actionBottomLip,
      borderTopColor: actionTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: actionBottomLip,
    },

    calendarCellPressed: { opacity: 0.72 },

    calendarNumber: {
      color: t.textPrimary,
      fontSize: 13.5,
      fontFamily: fonts.semibold,
    },

    calendarNumberOutside: { color: t.borderMuted },

    calendarNumberSelected: {
      color: t.textPrimary,
      fontFamily: fonts.bold,
    },

    calendarMoodContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      width: '100%',
      height: '100%',
    },

    calendarCornerNumber: {
      position: 'absolute',
      top: 2,
      left: 3,
      fontSize: 8.5,
      fontFamily: fonts.bold,
      color: t.borderMuted,
    },

    calendarCornerNumberSelected: {
      color: t.textPrimary,
    },

    todayIndicator: {
      position: 'absolute',
      bottom: 5,
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.action,
    },

    scheduledIndicator: {
      position: 'absolute',
      bottom: 5,
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: t.highlight,
    },

    completedIndicator: { backgroundColor: t.celebrate },

    indicatorOnSelected: { backgroundColor: t.textPrimary },

    /* Date Summary Header */
    dateHeader: {
      marginTop: 26,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    dateEyebrow: {
      color: t.highlight,
      fontSize: 10.5,
      fontFamily: fonts.bold,
      letterSpacing: 1.3,
    },

    dateTitle: {
      color: t.textPrimary,
      fontSize: 19,
      fontFamily: fonts.bold,
      marginTop: 3,
    },

    progressPill: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 12,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    progress: {
      color: t.textPrimary,
      fontSize: 12.5,
      fontFamily: fonts.bold,
    },

    /* Daily Summary Card */
    summaryCard: {
      marginTop: 12,
      padding: 18,
      borderRadius: 22,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },

    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 12,
    },

    summaryMetricBlock: {
      flex: 1,
      backgroundColor: surfaceWell,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    summaryLabel: {
      color: t.highlight,
      fontSize: 10,
      fontFamily: fonts.bold,
      letterSpacing: 1.1,
    },

    summaryValue: {
      color: t.action,
      fontSize: 30,
      fontFamily: fonts.bold,
      marginTop: 4,
    },

    summaryRight: { alignItems: 'flex-start' },

    summarySmallValue: {
      color: t.textPrimary,
      fontSize: 22,
      fontFamily: fonts.bold,
      marginTop: 8,
    },

    summaryDivider: {
      height: 1,
      backgroundColor: t.borderMuted,
      marginVertical: 14,
      opacity: 0.6,
    },

    summaryHint: {
      color: t.borderMuted,
      fontSize: 11.5,
      lineHeight: 17,
      fontFamily: fonts.medium,
    },

    readOnlyNotice: {
      marginTop: 12,
      padding: 16,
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

    readOnlyIconBadge: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },

    readOnlyCopy: { flex: 1, marginLeft: 12 },

    readOnlyTitle: {
      color: t.textPrimary,
      fontSize: 14.5,
      fontFamily: fonts.bold,
    },

    readOnlyBody: {
      color: t.borderMuted,
      fontSize: 11.5,
      lineHeight: 17,
      fontFamily: fonts.medium,
      marginTop: 3,
    },

    /* Journal / Diary Cards */
    diaryAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 14,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    diaryActionText: {
      color: t.action,
      fontSize: 12,
      fontFamily: fonts.bold,
    },

    diaryEmptyCard: {
      marginTop: 11,
      padding: 18,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },

    diaryEmptyCopy: { flex: 1 },

    diaryPlusButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    diaryCard: {
      marginTop: 11,
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },

    diaryCardPressed: { opacity: 0.85 },

    diaryCardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },

    diaryEntryTitle: {
      flex: 1,
      color: t.textPrimary,
      fontSize: 15.5,
      fontFamily: fonts.bold,
    },

    moodPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    moodText: {
      color: t.highlight,
      fontSize: 10.5,
      fontFamily: fonts.bold,
    },

    diaryEntryContent: {
      color: t.borderMuted,
      fontSize: 12.5,
      lineHeight: 19,
      fontFamily: fonts.medium,
      marginTop: 10,
    },

    diaryOpenHint: {
      color: t.action,
      fontSize: 11,
      fontFamily: fonts.bold,
      marginTop: 12,
    },

    /* Section Headers & Empty Record Cards */
    sectionHeader: { marginTop: 24 },

    sectionEyebrow: {
      color: t.highlight,
      fontSize: 10.5,
      fontFamily: fonts.bold,
      letterSpacing: 1.3,
    },

    sectionTitle: {
      color: t.textPrimary,
      fontSize: 18,
      fontFamily: fonts.bold,
      marginTop: 3,
    },

    emptyRecord: {
      marginTop: 11,
      padding: 18,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
    },

    emptyRecordTitle: {
      color: t.textPrimary,
      fontSize: 14.5,
      fontFamily: fonts.bold,
    },

    emptyRecordBody: {
      color: t.borderMuted,
      fontSize: 11.5,
      lineHeight: 17,
      fontFamily: fonts.medium,
      marginTop: 4,
    },

    futureAction: {
      minHeight: 72,
      marginTop: 12,
      paddingHorizontal: 14,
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

    futureActionIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
    },

    futureActionCopy: { flex: 1, marginLeft: 12 },

    futureActionTitle: {
      color: t.textPrimary,
      fontSize: 14,
      fontFamily: fonts.bold,
    },

    futureActionBody: {
      color: t.borderMuted,
      fontSize: 11,
      fontFamily: fonts.medium,
      marginTop: 2,
    },

    bottomSpacer: { height: 24 },

    /* Pulled-Tab Bottom Action Sheet */
    modalBackdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0, 0, 0, 0.58)',
    },

    actionSheet: {
      backgroundColor: t.bg,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 32,
      borderTopWidth: 1.5,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
    },

    pullTabPill: {
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.borderMuted,
      alignSelf: 'center',
      marginBottom: 14,
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    modalEyebrow: {
      color: t.highlight,
      fontSize: 10,
      fontFamily: fonts.bold,
      letterSpacing: 1.5,
    },

    modalTitle: {
      color: t.textPrimary,
      fontSize: 22,
      fontFamily: fonts.bold,
      marginTop: 3,
      maxWidth: 280,
    },

    modalCloseButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 2.5,
      borderBottomColor: surfaceBottomLip,
    },

    modalBody: {
      color: t.highlight,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: fonts.medium,
      marginTop: 10,
      marginBottom: 10,
    },

    actionOption: {
      minHeight: 76,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderTopColor: surfaceTopRim,
      borderBottomWidth: 3.5,
      borderBottomColor: surfaceBottomLip,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      marginTop: 10,
    },

    actionOptionIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surfaceWell,
      borderWidth: 1,
      borderColor: t.borderMuted,
      marginRight: 12,
    },

    actionOptionCopy: {
      flex: 1,
    },

    actionOptionTitle: {
      color: t.textPrimary,
      fontSize: 14.5,
      fontFamily: fonts.bold,
    },

    actionOptionSubtitle: {
      color: t.highlight,
      fontSize: 11.5,
      lineHeight: 16,
      fontFamily: fonts.medium,
      marginTop: 2,
    },
  });
}
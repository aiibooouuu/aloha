import { StyleSheet } from 'react-native';
import { fonts, ThemeTokens } from '@/constants/theme';

export function createStyles(t: ThemeTokens) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: t.bg,
    },

    content: {
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 160,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    eyebrow: {
      color: t.highlight,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.6,
    },

    title: {
      color: t.textPrimary,
      fontSize: 26,
      fontWeight: '700',
      marginTop: 5,
    },

    profileButton: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceRaised,
      borderWidth: 1,
      borderColor: t.borderMuted,

      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 16,
      shadowOffset: {
        width: 0,
        height: 4,
      },

      elevation: 8,
    },

    pressed: {
      opacity: 0.7,
    },

    clayWrapRaised: {
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    },

    clayWrapPressed: {
      shadowColor: '#000',
      shadowOpacity: 0.32,
      shadowRadius: 7,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },

    claySurface: {
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.07)',
      padding: 18,
    },

    claySurfaceInset: {
      borderColor: 'rgba(0,0,0,0.28)',
    },

    // Slimmer switcher: 42px tall, smaller medium-weight labels.
    modeToggleTrack: {
      marginTop: 18,
      height: 58,
      padding: 5,
      borderRadius: 29,
      backgroundColor: t.bgNav,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
      flexDirection: 'row',
      position: 'relative',
      overflow: 'hidden',

      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 5,
    },

    // Width and horizontal position are animated in HomeScreen.
    modeToggleActivePill: {
      position: 'absolute',
      top: 5,
      bottom: 5,
      left: 5,
      width: '50%',
      borderRadius: 24,
      overflow: 'hidden',

      shadowColor: '#000',
      shadowOpacity: 0.28,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },

    // Kept for compatibility; the pill now slides with Animated instead.
    modeToggleActivePillRight: {
      left: '50%',
      marginLeft: -4,
    },

    modeToggleActiveGradient: {
      flex: 1,
      borderRadius: 16,
    },

    modeOptionHit: {
      flex: 1,
      minHeight: 46,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },

    modeText: {
      color: t.highlight,
      fontFamily: fonts.bold,
      fontSize: 15,
      letterSpacing: 1.8,
    },

    modeTextActive: {
      color: t.textPrimary,
      fontFamily: fonts.extrabold,
      fontSize: 15,
      letterSpacing: 1.8,
    },

    metricsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 14,
    },

    // Sizing lives here — this reaches the actual flex item via outerStyle.
    metricCardOuter: {
      flex: 1,
      flexBasis: 0,
    },

    // Visuals only — reaches the inner gradient fill via style.
    metricCard: {
      minHeight: 128,
      padding: 14,
    },

    metricTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    metricIconBadge: {
      width: 40,
      height: 40,
      padding: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },

    metricBottom: {
      marginTop: 16,
    },

    metricLabel: {
      color: t.highlight,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.1,
      marginTop: 4,
    },

    metricValue: {
      color: t.textPrimary,
      fontSize: 23,
      fontWeight: '800',
    },

    metricDetail: {
      color: t.borderMuted,
      fontSize: 10,
      fontWeight: '600',
      letterSpacing: 0.3,
    },

    quoteFeature: {
      marginTop: 18,
      position: 'relative',
      paddingTop: 9,
    },

    quoteTab: {
      position: 'absolute',
      top: 0,
      left: 18,
      zIndex: 3,
      minHeight: 24,
      paddingHorizontal: 11,
      borderRadius: 10,
      backgroundColor: t.action,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.10)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,

      shadowColor: '#000',
      shadowOpacity: 0.30,
      shadowRadius: 7,
      shadowOffset: { width: 0, height: 3 },
      elevation: 5,
    },

    quoteTabText: {
      color: t.textPrimary,
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 1.1,
    },

    quoteSurface: {
      minHeight: 70,
      paddingHorizontal: 20,
      paddingTop: 25,
      paddingBottom: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },

    quoteText: {
      width: '100%',
      color: t.textPrimary,
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '600',
      textAlign: 'center',
    },

    contextCard: {
      marginTop: 14,
      minHeight: 78,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },

    contextIconBadge: {
      width: 42,
      height: 42,
      padding: 0,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },

    // flexShrink lets long titles and subtitles wrap instead of clipping.
    contextBody: {
      flex: 1,
      flexShrink: 1,
    },

    contextEyebrow: {
      color: t.highlight,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.3,
    },

    contextTitle: {
      color: t.textPrimary,
      fontSize: 16,
      fontWeight: '700',
      marginTop: 5,
    },

    contextSubtitle: {
      color: t.highlight,
      fontSize: 12,
      lineHeight: 17,
      marginTop: 4,
    },

    sectionHeader: {
      marginTop: 24,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },

    sectionEyebrow: {
      color: t.highlight,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.4,
    },

    sectionTitle: {
      color: t.textPrimary,
      fontFamily: fonts.bold,
      fontSize: 22,
      marginTop: 4,
    },

    progress: {
      color: t.action,
      fontSize: 13,
      fontWeight: '700',
    },

    checklist: {
      marginTop: 12,
      gap: 7,
    },

    checkItem: {
      minHeight: 54,
      borderRadius: 16,
      paddingHorizontal: 12,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      flexDirection: 'row',
      alignItems: 'center',
    },

    checkItemPressed: {
      backgroundColor: t.bgNav,
    },

    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: t.borderMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },

    checkboxCompleted: {
      backgroundColor: t.action,
      borderColor: t.action,
    },

    checkCopy: {
      flex: 1,
      marginLeft: 12,
    },

    checkTitle: {
      color: t.textPrimary,
      fontFamily: fonts.semibold,
      fontSize: 14,
    },

    // Completed tasks are muted (the whole row is also dimmed in HomeScreen),
    // not struck through.
    checkTitleCompleted: {
      color: t.highlight,
      textDecorationLine: 'none',
    },

    // Now only ever holds WeightDots — no time/meta text renders here
    // anymore, on any item.
    checkMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 3,
    },

    weightDots: {
      flexDirection: 'row',
      gap: 3,
    },

    weightDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.borderMuted,
      opacity: 0.4,
    },

    weightDotFilled: {
      backgroundColor: t.action,
      opacity: 1,
    },

    addItem: {
      minHeight: 48,
      marginTop: 8,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.borderMuted,
      borderStyle: 'dashed',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },

    addItemText: {
      color: t.highlight,
      fontSize: 13,
      fontWeight: '600',
    },

    bottomStats: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 12,
    },

    statCard: {
      flex: 1,
      minHeight: 110,
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,

      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 16,
      shadowOffset: {
        width: 0,
        height: 4,
      },

      elevation: 4,
    },

    statLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    statLabel: {
      color: t.highlight,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.2,
    },

    statValueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      marginTop: 10,
    },

    statValue: {
      color: t.textPrimary,
      fontSize: 20,
      fontWeight: '700',
    },

    statMeta: {
      color: t.borderMuted,
      fontSize: 11,
      marginTop: 4,
    },

    weekHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    weekAverage: {
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '800',
    },

    weekChart: {
      marginTop: 8,
    },

    weekDays: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 1,
      marginTop: -1,
    },

    weekDay: {
      width: 16,
      alignItems: 'center',
    },

    weekDayText: {
      color: t.highlight,
      fontSize: 9,
      fontWeight: '700',
    },

    bottomSpacer: {
      height: 20,
    },

    hero: {
      alignItems: 'center',
      marginTop: 8,
      marginBottom: 4,
    },

    scoreGauge: {
      width: 260,
      height: 260,
      alignItems: 'center',
      justifyContent: 'center',
    },

    avatarInsideGauge: {
      position: 'absolute',
      width: 220,
      height: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },

    heroScore: {
      color: t.textPrimary,
      fontFamily: fonts.extrabold,
      fontSize: 38,
      marginTop: 8,
    },

    heroScoreLabel: {
      color: t.highlight,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.3,
      marginTop: 2,
    },

    scoreBreakdown: {
      marginTop: 18,
      minHeight: 58,
      paddingHorizontal: 22,
      paddingVertical: 10,
      borderRadius: 16,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.borderMuted,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },

    scoreBreakdownItem: {
      minWidth: 72,
      alignItems: 'center',
    },

    scoreBreakdownLabel: {
      color: t.highlight,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.2,
    },

    scoreBreakdownValue: {
      color: t.textPrimary,
      fontSize: 20,
      fontWeight: '800',
      marginTop: 2,
    },

    scoreBreakdownDivider: {
      width: 1,
      height: 30,
      backgroundColor: t.borderMuted,
      marginHorizontal: 12,
    },

    // -------------------------------------------------------------------
    // Add-task modal — flat claymorphism, no gradients anywhere below.
    // -------------------------------------------------------------------

    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(6,3,10,0.66)',
      justifyContent: 'flex-end',
      padding: 20,
    },

    modalCard: {
      padding: 22,
    },

    modalTitle: {
      color: t.textPrimary,
      fontFamily: fonts.bold,
      fontSize: 18,
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },

    modalCloseOuter: {
      alignSelf: 'flex-start',
    },

    modalCloseButton: {
      width: 32,
      height: 32,
      padding: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },

    modalInputSurface: {
      minHeight: 52,
      padding: 0,
      justifyContent: 'center',
    },

    modalInput: {
      minHeight: 52,
      paddingHorizontal: 16,
      color: t.textPrimary,
      fontFamily: fonts.medium,
      fontSize: 15,
      backgroundColor: 'transparent',
      borderRadius: 16,
    },

    modalSectionLabel: {
      color: t.highlight,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.2,
      marginTop: 20,
      marginBottom: 10,
    },

    weightPickerRow: {
      flexDirection: 'row',
      gap: 8,
    },

    weightOptionHit: {
      flex: 1,
    },

    weightOptionCard: {
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
    },

    weightOptionCardInactive: {
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
    },

    weightOptionLabel: {
      color: t.highlight,
      fontSize: 12,
      fontWeight: '700',
    },

    weightOptionLabelActive: {
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '800',
    },

    weightOptionPoints: {
      color: t.borderMuted,
      fontSize: 10,
      marginTop: 2,
    },

    weightOptionPointsActive: {
      color: 'rgba(255,255,255,0.85)',
      fontSize: 10,
      marginTop: 2,
    },

    modalActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 22,
    },

    modalCancelHit: {
      flex: 1,
    },

    modalCancel: {
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },

    modalCancelText: {
      color: t.highlight,
      fontSize: 14,
      fontWeight: '700',
    },

    modalSubmitHit: {
      flex: 1,
    },

    modalSubmit: {
      minHeight: 48,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },

    modalSubmitDisabled: {
      opacity: 0.5,
    },

    modalSubmitText: {
      color: t.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
  });
}
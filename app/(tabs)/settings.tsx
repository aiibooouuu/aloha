import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
Animated,
Pressable,

ScrollView,
StyleSheet,
Text,
View,
} from 'react-native';
import {
ChevronRight,
Database,
Download,
Eye,
Info,
KeyRound,
Moon,
Settings2,
ShieldCheck,
SlidersHorizontal,
Smartphone,
Sun,
SunMoon,
Upload,
UserRound,
} from 'lucide-react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/theme-context';
import { type ThemeTokens, fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';
import BlobatarAvatar from '@/components/BlobatarAvatar';
import { getUserProfile, type UserProfile } from '@/storage/profile';
import { useRouter } from 'expo-router';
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

function SettingsPixelBackdrop({ surfaceColor }: { surfaceColor: string }) {
const ringTone = adjustColor(surfaceColor, 8);
const dotTone = adjustColor(surfaceColor, 4);

return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
        <Defs>
        <Pattern
            id="settingsPixelPattern"
            width={BG_TILE}
            height={BG_TILE}
            patternUnits="userSpaceOnUse"
        >
            <Path d={BG_RINGS_D} fill={ringTone} opacity={0.25} />
            <Path d={BG_DOTS_D} fill={dotTone} opacity={0.2} />
        </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#settingsPixelPattern)" />
    </Svg>
    </View>
);
}

/* -------------------------------------------------------------------------- */
/*  Custom Tactile 3D Clay Slider Toggle (Replaces simplistic native Switch)  */
/* -------------------------------------------------------------------------- */

function ClayToggle({
value,
onValueChange,
tokens,
accessibilityLabel,
}: {
value: boolean;
onValueChange: (next: boolean) => void;
tokens: ThemeTokens;
accessibilityLabel: string;
}) {
const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

useEffect(() => {
    Animated.spring(anim, {
    toValue: value ? 1 : 0,
    friction: 6,
    tension: 160,
    useNativeDriver: true,
    }).start();
}, [value, anim]);

const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 22],
});

const trackBg = value ? tokens.action : adjustColor(tokens.surface, -8);
const trackBorder = value
    ? adjustColor(tokens.action, -16)
    : tokens.borderMuted;
const thumbColor = value ? tokens.textPrimary : adjustColor(tokens.surface, 10);

return (
    <Pressable
    accessibilityRole="switch"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ checked: value }}
    hitSlop={8}
    onPress={() => onValueChange(!value)}
    style={[
        toggleStyles.track,
        {
        backgroundColor: trackBg,
        borderColor: trackBorder,
        },
    ]}
    >
    <Animated.View
        style={[
        toggleStyles.thumb,
        {
            backgroundColor: thumbColor,
            borderColor: trackBorder,
            transform: [{ translateX }],
        },
        ]}
    >
        <View
        style={[
            toggleStyles.thumbGrip,
            { backgroundColor: value ? tokens.action : tokens.borderMuted },
        ]}
        />
    </Animated.View>
    </Pressable>
);
}

const toggleStyles = StyleSheet.create({
track: {
    width: 54,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 3,
    justifyContent: 'center',
},
thumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
},
thumbGrip: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.65,
},
});

/* -------------------------------------------------------------------------- */
/*  Segmented Clay Theme Switcher (Light / Dark)                              */
/* -------------------------------------------------------------------------- */

function ThemeModeSlider({
mode,
onSelectMode,
tokens,
}: {
mode: 'light' | 'dark';
onSelectMode: (m: 'light' | 'dark') => void;
tokens: ThemeTokens;
}) {
const isDark = mode === 'dark';
const wellBg = adjustColor(tokens.surface, -7);

return (
    <View
    style={[
        themeSliderStyles.track,
        {
        backgroundColor: wellBg,
        borderColor: tokens.borderMuted,
        },
    ]}
    >
    <Pressable
        accessibilityRole="button"
        accessibilityLabel="Light theme"
        accessibilityState={{ selected: !isDark }}
        onPress={() => onSelectMode('light')}
        style={[
        themeSliderStyles.pill,
        !isDark && {
            backgroundColor: tokens.action,
            borderColor: adjustColor(tokens.action, -14),
            borderBottomWidth: 2.5,
        },
        ]}
    >
        <Sun
        size={13}
        strokeWidth={2.4}
        color={!isDark ? tokens.textPrimary : tokens.borderMuted}
        />
        <Text
        style={[
            themeSliderStyles.pillText,
            {
            color: !isDark ? tokens.textPrimary : tokens.borderMuted,
            fontFamily: !isDark ? fonts.bold : fonts.semibold,
            },
        ]}
        >
        Light
        </Text>
    </Pressable>

    <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dark theme"
        accessibilityState={{ selected: isDark }}
        onPress={() => onSelectMode('dark')}
        style={[
        themeSliderStyles.pill,
        isDark && {
            backgroundColor: tokens.action,
            borderColor: adjustColor(tokens.action, -14),
            borderBottomWidth: 2.5,
        },
        ]}
    >
        <Moon
        size={13}
        strokeWidth={2.4}
        color={isDark ? tokens.textPrimary : tokens.borderMuted}
        />
        <Text
        style={[
            themeSliderStyles.pillText,
            {
            color: isDark ? tokens.textPrimary : tokens.borderMuted,
            fontFamily: isDark ? fonts.bold : fonts.semibold,
            },
        ]}
        >
        Dark
        </Text>
    </Pressable>
    </View>
);
}

const themeSliderStyles = StyleSheet.create({
track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 3,
    gap: 4,
},
pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
},
pillText: {
    fontSize: 11.5,
},
});

/* -------------------------------------------------------------------------- */
/*  Setting Row & Section Components                                          */
/* -------------------------------------------------------------------------- */

type SettingRowProps = {
icon: React.ReactNode;
title: string;
description?: string;
value?: string;
rightElement?: React.ReactNode;
onPress?: () => void;
showChevron?: boolean;
isLast?: boolean;
};

function SettingRow({
icon,
title,
description,
value,
rightElement,
onPress,
showChevron = true,
isLast = false,
}: SettingRowProps) {
const { tokens } = useTheme();
const styles = useMemo(() => createStyles(tokens), [tokens]);

return (
    <Pressable
    accessibilityRole={onPress ? 'button' : 'none'}
    disabled={!onPress}
    onPress={onPress}
    style={({ pressed }) => [
        styles.settingRow,
        !isLast && styles.settingRowDivider,
        pressed && onPress && styles.settingRowPressed,
    ]}
    >
    <View style={styles.settingIcon}>{icon}</View>

    <View style={styles.settingCopy}>
        <Text style={styles.settingTitle}>{title}</Text>

        {description && (
        <Text style={styles.settingDescription}>{description}</Text>
        )}
    </View>

    {rightElement ? (
        rightElement
    ) : (
        <>
        {value && (
            <View style={styles.valuePill}>
            <Text style={styles.settingValue}>{value}</Text>
            </View>
        )}

        {showChevron && (
            <ChevronRight
            size={18}
            strokeWidth={2.2}
            color={tokens.borderMuted}
            style={{ marginLeft: 6 }}
            />
        )}
        </>
    )}
    </Pressable>
);
}

type SettingsSectionProps = {
title: string;
children: React.ReactNode;
};

function SettingsSection({ title, children }: SettingsSectionProps) {
const { tokens } = useTheme();
const styles = useMemo(() => createStyles(tokens), [tokens]);

return (
    <View style={styles.section}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.sectionCard}>{children}</View>
    </View>
);
}

/* -------------------------------------------------------------------------- */
/*  MAIN SETTINGS SCREEN                                                      */
/* -------------------------------------------------------------------------- */

export default function SettingsScreen() {
const { mode, tokens, setMode, toggleMode } = useTheme();
const styles = useMemo(() => createStyles(tokens), [tokens]);

const [presenceVisible, setPresenceVisible] = useState(true);
const [profile, setProfile] = useState<UserProfile | null>(null);
const router = useRouter();

useEffect(() => {
    let cancelled = false;
    getUserProfile().then((saved) => {
    if (!cancelled) setProfile(saved);
    });
    return () => {
    cancelled = true;
    };
}, []);

return (
    <SafeAreaView style={styles.safeArea}>
    <SettingsPixelBackdrop surfaceColor={tokens.surface} />

    <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
    >
        {/* ---------------- 1. HEADER ---------------- */}
        <View style={styles.header}>
        <View>
            <Text style={styles.eyebrow}>YOUR SPACE</Text>
            <Text style={styles.title}>Settings</Text>
        </View>

        <View style={styles.headerMark}>
            <Settings2 size={20} strokeWidth={2.2} color={tokens.action} />
        </View>
        </View>

        {/* ---------------- 2. PROFILE CARD ---------------- */}
        <View style={styles.profileCard}>
        <View style={styles.profileAvatar}>
            <BlobatarAvatar
            name={profile?.avatarSeed ?? profile?.name ?? 'Aloha'}
            size={44}
            />
        </View>

        <View style={styles.profileCopy}>
            <Text style={styles.profileName}>
            {profile?.name ?? 'Your profile'}
            </Text>
            <Text style={styles.profileId}>Identity stays on this device</Text>
        </View>

        <ChevronRight size={19} strokeWidth={2.2} color={tokens.borderMuted} />
        </View>

        {/* ---------------- 3. PERSONALIZE (THEME SLIDER AT THE TOP FOR EASY ACCESS) ---------------- */}
        <SettingsSection title="PERSONALIZE">
        <SettingRow
            icon={
            <SunMoon size={18} strokeWidth={2.1} color={tokens.action} />
            }
            title="Appearance"
            description={
            mode === 'dark' ? 'Balsamico & Walnut' : 'Blush Oat & Dusty Rose'
            }
            onPress={toggleMode}
            rightElement={
            <ThemeModeSlider
                mode={mode}
                onSelectMode={(next) => {
                if (setMode) {
                    setMode(next);
                } else if (next !== mode) {
                    toggleMode();
                }
                }}
                tokens={tokens}
            />
            }
        />

        <SettingRow
            icon={
            <SlidersHorizontal
                size={18}
                strokeWidth={2.1}
                color={tokens.highlight}
            />
            }
            title="Habits & priorities"
            description="Choose what contributes to your score"
            isLast
        />
        </SettingsSection>

        {/* ---------------- 4. PRIVACY (WITH CUSTOM CLAY SLIDER TOGGLE) ---------------- */}
        <SettingsSection title="PRIVACY">
        <SettingRow
            icon={<Eye size={18} strokeWidth={2.1} color={tokens.action} />}
            title="Presence visibility"
            description="Let friends see when you're around"
            onPress={() => setPresenceVisible((v) => !v)}
            rightElement={
            <ClayToggle
                accessibilityLabel="Presence visibility"
                value={presenceVisible}
                onValueChange={setPresenceVisible}
                tokens={tokens}
            />
            }
        />

        <SettingRow
            icon={
            <ShieldCheck
                size={18}
                strokeWidth={2.1}
                color={tokens.highlight}
            />
            }
            title="Privacy controls"
            description="Control visibility per friend"
            isLast
        />
        </SettingsSection>

        {/* ---------------- 5. ACCOUNT ---------------- */}
        <SettingsSection title="ACCOUNT">
        <SettingRow
            icon={
            <UserRound size={18} strokeWidth={2.1} color={tokens.highlight} />
            }
            title="Profile"
            description="Name, picture and identity"
            isLast
        />
        </SettingsSection>

        {/* ---------------- 6. SECURITY ---------------- */}
        <SettingsSection title="SECURITY">
        <SettingRow
            icon={
            <KeyRound size={18} strokeWidth={2.1} color={tokens.highlight} />
            }
            title="PIN & biometrics"
            description="Protect access to Aloha"
            value="Enabled"
        />

        <SettingRow
        icon={
            <Upload size={18} strokeWidth={2.1} color={tokens.highlight} />
        }
        title="Backup & restore"
        description="Encrypted backup and identity recovery"
        onPress={() => router.push('/backup')}
        />

        <SettingRow
            icon={
            <Smartphone
                size={18}
                strokeWidth={2.1}
                color={tokens.highlight}
            />
            }
            title="Connected devices"
            description="Restore your identity on a new device"
            isLast
        />
        </SettingsSection>

        {/* ---------------- 7. ABOUT ---------------- */}
        <SettingsSection title="ABOUT">
        <SettingRow
            icon={<Info size={18} strokeWidth={2.1} color={tokens.highlight} />}
            title="About Aloha"
            description="How Aloha works and what it stores"
        />

        <SettingRow
            icon={
            <Database size={18} strokeWidth={2.1} color={tokens.highlight} />
            }
            title="Data & privacy"
            description="Local data, relay and privacy details"
        />

        <SettingRow
            icon={
            <Download size={18} strokeWidth={2.1} color={tokens.highlight} />
            }
            title="Export data"
            description="Create a manual data export"
        />

        <View style={styles.versionRow}>
            <Text style={styles.versionLabel}>ALOHA</Text>
            <Text style={styles.versionValue}>Version 0.1.0</Text>
        </View>
        </SettingsSection>

        {/* ---------------- 8. PRIVACY FOOTER CARD ---------------- */}
        <View style={styles.privacyCard}>
        <View style={styles.privacyIcon}>
            <ShieldCheck size={19} strokeWidth={2.1} color={tokens.action} />
        </View>

        <View style={styles.privacyCopy}>
            <Text style={styles.privacyTitle}>Built around your privacy</Text>
            <Text style={styles.privacyBody}>
            Your local data and identity remain under your control. Aloha
            does not need a cloud account to unlock the app.
            </Text>
        </View>
        </View>

        <Text style={styles.footer}>Made for better days.</Text>

        <View style={styles.bottomSpacer} />
    </ScrollView>
    </SafeAreaView>
);
}

function createStyles(t: ThemeTokens) {
const surfaceTopRim = adjustColor(t.surface, 8);
const surfaceBottomLip = adjustColor(t.surface, -8);
const surfaceWell = adjustColor(t.surface, -5);

return StyleSheet.create({
    safeArea: {
    flex: 1,
    backgroundColor: t.bg,
    },

    content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 120,
    },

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

    headerMark: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3.5,
    borderBottomColor: surfaceBottomLip,
    },

    profileCard: {
    minHeight: 82,
    marginTop: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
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

    profileAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    profileCopy: {
    flex: 1,
    marginLeft: 13,
    },

    profileName: {
    color: t.textPrimary,
    fontSize: 16,
    fontFamily: fonts.bold,
    },

    profileId: {
    color: t.borderMuted,
    fontSize: 11.5,
    fontFamily: fonts.medium,
    marginTop: 2,
    },

    section: {
    marginTop: 24,
    },

    sectionTitle: {
    color: t.highlight,
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    marginBottom: 9,
    },

    sectionCard: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.borderMuted,
    borderTopColor: surfaceTopRim,
    borderBottomWidth: 3.5,
    borderBottomColor: surfaceBottomLip,
    },

    settingRow: {
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    },

    settingRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: surfaceWell,
    },

    settingRowPressed: {
    backgroundColor: surfaceWell,
    },

    settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    settingCopy: {
    flex: 1,
    marginLeft: 12,
    paddingRight: 8,
    },

    settingTitle: {
    color: t.textPrimary,
    fontSize: 14,
    fontFamily: fonts.bold,
    },

    settingDescription: {
    color: t.borderMuted,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: fonts.medium,
    marginTop: 2,
    },

    valuePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    settingValue: {
    color: t.highlight,
    fontSize: 11,
    fontFamily: fonts.bold,
    },

    privacyCard: {
    marginTop: 22,
    padding: 16,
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

    privacyIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surfaceWell,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    privacyCopy: {
    flex: 1,
    marginLeft: 12,
    },

    privacyTitle: {
    color: t.textPrimary,
    fontSize: 14,
    fontFamily: fonts.bold,
    },

    privacyBody: {
    color: t.borderMuted,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fonts.medium,
    marginTop: 3,
    },

    versionRow: {
    minHeight: 50,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: surfaceWell,
    },

    versionLabel: {
    color: t.highlight,
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.2,
    },

    versionValue: {
    color: t.borderMuted,
    fontSize: 11,
    fontFamily: fonts.semibold,
    },

    footer: {
    color: t.borderMuted,
    fontSize: 11.5,
    fontFamily: fonts.medium,
    textAlign: 'center',
    marginTop: 22,
    },

    bottomSpacer: {
    height: 24,
    },
});
}
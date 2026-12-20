import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
Animated,
Modal,
Pressable,
TextInput,
ScrollView,
StyleSheet,
Text,
View,
} from 'react-native';
import {
ChevronRight,
Database,
Eye,
Info,
Moon,
Settings2,
ShieldCheck,
Sun,
SunMoon,
Upload,
X,
Check,
} from 'lucide-react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import SeasonalParticleLayer from '@/components/SeasonalParticleLayer';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/theme-context';
import { adjustColor } from '@/components/ClaySurface';
import BlobatarAvatar from '@/components/BlobatarAvatar';
import { getUserProfile, type UserProfile } from '@/storage/profile';
import { useRouter } from 'expo-router';
import {
SEASONAL_THEMES,
type SeasonalThemeId,
type ThemeTokens,
fonts,
} from '@/constants/theme';
import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import { saveUserProfile } from '@/storage/profile';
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

const PIXEL_RING = ['.###.', '#...#', '#...#', '#...#', '.###.'];
const PIXEL_PLUS = ['.#.', '###', '.#.'];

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

const SEASONAL_OPTIONS = Object.values(SEASONAL_THEMES);

type PixelParticleKind = 'petal' | 'sun' | 'leaf' | 'rain' | 'snow';

function SeasonalThemeCard({
season,
selected,
onPress,
active,
tokens,
}: {
season: (typeof SEASONAL_OPTIONS)[number];
selected: boolean;
onPress: () => void;
active: boolean;
tokens: ThemeTokens;
}) {
// The explicit cast keeps the 'none' option out of the particle renderer.
const kind: PixelParticleKind | null =
    season.particle === 'none'
    ? null
    : (season.particle as PixelParticleKind);

// The card is a clay surface like every other card in the app; only the
// preview window carries the season's colour.
const cardBg = adjustColor(tokens.surface, -4);
const windowBase = adjustColor(season.accent, -46);

return (
    <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${season.label} seasonal theme`}
    accessibilityState={{ selected }}
    onPress={onPress}
    style={({ pressed }) => ({
        width: '48.3%',
        borderRadius: 20,
        padding: 7,
        backgroundColor: cardBg,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? season.accent : tokens.borderMuted,
        borderTopColor: selected ? season.accent : adjustColor(tokens.surface, 8),
        borderBottomWidth: 3.5,
        borderBottomColor: selected
        ? adjustColor(season.accent, -16)
        : adjustColor(tokens.surface, -12),
        transform: [{ scale: pressed ? 0.985 : 1 }],
    })}
    >
    {/* Preview window */}
    <View
        style={{
        height: 88,
        borderRadius: 14,
        overflow: 'hidden',
        backgroundColor: windowBase,
        borderWidth: 1,
        borderColor: adjustColor(season.accent, -30),
        }}
    >
        {/* A veil of the app surface pulls the season colour toward the app palette. */}
        <View
        pointerEvents="none"
        style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tokens.surface, opacity: 0.22 },
        ]}
        />

        {kind && (
        <SeasonalParticleLayer
            kind={kind}
            colors={season.particleColors?.length ? season.particleColors : ['#FFFFFF']}
            active={active}
        />
        )}

        {selected && (
        <View
            style={{
            position: 'absolute',
            top: 6,
            right: 6,
            width: 21,
            height: 21,
            borderRadius: 11,
            backgroundColor: season.accent,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.45)',
            alignItems: 'center',
            justifyContent: 'center',
            }}
        >
            <Check size={13} color="#FFFFFF" strokeWidth={3} />
        </View>
        )}
    </View>

    {/* Label sits on the clay surface, never on the artwork */}
    <View style={{ paddingHorizontal: 5, paddingTop: 9, paddingBottom: 4 }}>
        <Text
        numberOfLines={1}
        style={{
            color: tokens.textPrimary,
            fontFamily: fonts.bold,
            fontSize: 13,
        }}
        >
        {season.label}
        </Text>
        <Text
        numberOfLines={2}
        style={{
            color: tokens.borderMuted,
            fontFamily: fonts.medium,
            fontSize: 10.5,
            lineHeight: 14.5,
            marginTop: 2,
            minHeight: 29,
        }}
        >
        {season.description}
        </Text>
    </View>
    </Pressable>
);
}

function AppearanceModal({
visible,
onClose,
mode,
onSelectMode,
selectedSeason,
onSelectSeason,
tokens,
}: {
visible: boolean;
onClose: () => void;
mode: 'light' | 'dark';
onSelectMode: (mode: 'light' | 'dark') => void;
selectedSeason: SeasonalThemeId;
onSelectSeason: (season: SeasonalThemeId) => void;
tokens: ThemeTokens;
}) {
return (
    <Modal
    visible={visible}
    transparent
    animationType="fade"
    statusBarTranslucent
    onRequestClose={onClose}
    >
    <View
        style={{
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.68)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 18,
        paddingVertical: 34,
        }}
    >
        <View
        style={{
            width: '100%',
            maxWidth: 480,
            maxHeight: '88%',
            overflow: 'hidden',
            borderRadius: 26,
            backgroundColor: tokens.surface,
            borderWidth: 1,
            borderColor: tokens.borderMuted,
            borderBottomWidth: 4,
            borderBottomColor: adjustColor(tokens.surface, -12),
        }}
        >
        <View
            style={{
            paddingHorizontal: 19,
            paddingTop: 18,
            paddingBottom: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottomWidth: 1,
            borderBottomColor: adjustColor(tokens.surface, -7),
            }}
        >
            <View style={{ flex: 1, paddingRight: 12 }}>
            <Text
                style={{
                color: tokens.textPrimary,
                fontSize: 21,
                fontFamily: fonts.bold,
                }}
            >
                Appearance
            </Text>
            <Text
                style={{
                color: tokens.borderMuted,
                fontSize: 11,
                fontFamily: fonts.medium,
                marginTop: 2,
                }}
            >
                Make Aloha feel like yours.
            </Text>
            </View>

            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close appearance settings"
            hitSlop={10}
            onPress={onClose}
            style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: adjustColor(tokens.surface, -8),
                borderWidth: 1,
                borderColor: tokens.borderMuted,
            }}
            >
            <X size={19} color={tokens.textPrimary} />
            </Pressable>
        </View>

        <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 17, paddingBottom: 20 }}
        >
            <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 2,
                paddingTop: 1,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: adjustColor(tokens.surface, -7),
            }}
            >
            <View style={{ flex: 1, paddingRight: 12 }}>
                <Text
                style={{
                    color: tokens.textPrimary,
                    fontSize: 13,
                    fontFamily: fonts.bold,
                }}
                >
                Base appearance
                </Text>
                <Text
                style={{
                    color: tokens.borderMuted,
                    fontSize: 10.5,
                    fontFamily: fonts.medium,
                    marginTop: 2,
                }}
                >
                Choose your Aloha palette.
                </Text>
            </View>
            <ThemeModeSlider
                mode={mode}
                onSelectMode={onSelectMode}
                tokens={tokens}
            />
            </View>

            <View style={{ marginTop: 17, marginBottom: 12 }}>
            <Text
                style={{
                color: tokens.textPrimary,
                fontSize: 14,
                fontFamily: fonts.bold,
                }}
            >
                Seasonal atmosphere
            </Text>
            <Text
                style={{
                color: tokens.borderMuted,
                fontSize: 11,
                fontFamily: fonts.medium,
                marginTop: 3,
                }}
            >
                Pick a little atmosphere for your space.
            </Text>
            </View>

            <View
            style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                rowGap: 11,
            }}
            >
            {SEASONAL_OPTIONS.map((season) => (
                <SeasonalThemeCard
                key={season.id}
                season={season}
                selected={selectedSeason === season.id}
                onPress={() => onSelectSeason(season.id)}
                active={visible}
                tokens={tokens}
                />
            ))}
            </View>
        </ScrollView>
        </View>
    </View>
    </Modal>
);
}

const themeSliderStyles = StyleSheet.create({
track: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 13,
    borderWidth: 1.25,
    padding: 3,
    gap: 2,
},
pill: {
    minHeight: 29,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
},
pillText: {
    fontSize: 10.5,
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


type InfoSection = {
  heading: string;
  body: string;
};

function SettingsInfoModal({
  visible,
  onClose,
  title,
  subtitle,
  sections,
  tokens,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  sections: InfoSection[];
  tokens: ThemeTokens;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.68)',
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 18,
          paddingVertical: 30,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 460,
            maxHeight: '86%',
            overflow: 'hidden',
            borderRadius: 25,
            backgroundColor: tokens.surface,
            borderWidth: 1,
            borderColor: tokens.borderMuted,
            borderBottomWidth: 4,
            borderBottomColor: adjustColor(tokens.surface, -12),
          }}
        >
          <View
            style={{
              paddingHorizontal: 19,
              paddingTop: 19,
              paddingBottom: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottomWidth: 1,
              borderBottomColor: adjustColor(tokens.surface, -7),
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text
                style={{
                  color: tokens.textPrimary,
                  fontSize: 20,
                  fontFamily: fonts.bold,
                }}
              >
                {title}
              </Text>
              <Text
                style={{
                  color: tokens.borderMuted,
                  fontSize: 11,
                  lineHeight: 16,
                  fontFamily: fonts.medium,
                  marginTop: 3,
                }}
              >
                {subtitle}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
              hitSlop={10}
              onPress={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: adjustColor(tokens.surface, -8),
                borderWidth: 1,
                borderColor: tokens.borderMuted,
              }}
            >
              <X size={19} color={tokens.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 17, paddingBottom: 22 }}
          >
            {sections.map((section, index) => (
              <View
                key={section.heading}
                style={{
                  paddingVertical: 13,
                  borderBottomWidth: index === sections.length - 1 ? 0 : 1,
                  borderBottomColor: adjustColor(tokens.surface, -7),
                }}
              >
                <Text
                  style={{
                    color: tokens.textPrimary,
                    fontSize: 13,
                    fontFamily: fonts.bold,
                    marginBottom: 5,
                  }}
                >
                  {section.heading}
                </Text>
                <Text
                  style={{
                    color: tokens.borderMuted,
                    fontSize: 11.5,
                    lineHeight: 18,
                    fontFamily: fonts.medium,
                  }}
                >
                  {section.body}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*  MAIN SETTINGS SCREEN                                                      */
/* -------------------------------------------------------------------------- */

export default function SettingsScreen() {
    const {
        mode,
        tokens,
        setMode,
        seasonalTheme,
        setSeasonalTheme,
    } = useTheme();
const styles = useMemo(() => createStyles(tokens), [tokens]);

const [presenceVisible, setPresenceVisible] = useState(true);
const [appearanceOpen, setAppearanceOpen] = useState(false);
const [infoModal, setInfoModal] = useState<'privacy' | 'about' | 'data' | null>(null);
const [profile, setProfile] = useState<UserProfile | null>(null);
const router = useRouter();
const [profileOpen, setProfileOpen] = useState(false);
const [profileName, setProfileName] = useState('');
const [profileUsername, setProfileUsername] = useState('');
const [profileSaving, setProfileSaving] = useState(false);
const [profileError, setProfileError] = useState('');
useEffect(() => {
    let cancelled = false;
    getUserProfile().then((saved) => {
    if (!cancelled) setProfile(saved);
    });
    return () => {
    cancelled = true;
    };
}, []);
const openProfileEditor = async () => {
  try {
    setProfileError('');

    const [savedProfile, identity] = await Promise.all([
      getUserProfile(),
      getDeviceIdentityV3(),
    ]);

    if (!identity) {
      setProfileError('Your Aloha identity is unavailable.');
      return;
    }

    setProfile(savedProfile);
    setProfileName(savedProfile?.name ?? '');
    setProfileUsername(
      savedProfile?.username ?? identity.deviceId,
    );

    setProfileOpen(true);
  } catch (error) {
    console.error('Could not open profile editor:', error);
    setProfileError('Could not load your profile.');
  }
};

const saveProfileChanges = async () => {
  const normalizedName = profileName.trim();

  if (!normalizedName) {
    setProfileError('Please enter a nickname.');
    return;
  }

  try {
    setProfileSaving(true);
    setProfileError('');

    const identity = await getDeviceIdentityV3();

    if (!identity) {
      throw new Error('Your Aloha identity is unavailable.');
    }

    const updatedProfile = await saveUserProfile(
      normalizedName,
      identity.deviceId,
    );

    setProfile(updatedProfile);
    setProfileUsername(updatedProfile.username ?? identity.deviceId);
    setProfileOpen(false);
  } catch (error) {
    console.error('Could not save profile:', error);
    setProfileError(
      error instanceof Error
        ? error.message
        : 'Could not save your profile.',
    );
  } finally {
    setProfileSaving(false);
  }
};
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
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit your profile"
            onPress={openProfileEditor}
            style={({ pressed }) => [
                styles.profileCard,
                pressed && { opacity: 0.82 },
            ]}
            >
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

                <Text style={styles.profileId}>
                {'Your permanent identity'}
                </Text>
            </View>

            <ChevronRight
                size={19}
                strokeWidth={2.2}
                color={tokens.borderMuted}
            />
        </Pressable>

        {/* ---------------- 3. PERSONALIZE (THEME SLIDER AT THE TOP FOR EASY ACCESS) ---------------- */}
        <SettingsSection title="PERSONALIZE">
        <SettingRow
            icon={
            <SunMoon size={18} strokeWidth={2.1} color={tokens.action} />
            }
            title="Appearance"
            description={`${mode === 'dark' ? 'Dark' : 'Light'} · ${SEASONAL_THEMES[seasonalTheme].label}`}
            onPress={() => setAppearanceOpen(true)}
            value="Customize"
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
            description="See what Aloha accesses and shares"
            onPress={() => setInfoModal('privacy')}
            isLast
        />
        </SettingsSection>


        {/* ---------------- 6. SECURITY ---------------- */}
        <SettingsSection title="SECURITY">
        <SettingRow
        icon={
            <Upload size={18} strokeWidth={2.1} color={tokens.highlight} />
        }
        title="Backup & restore"
        description="Encrypted backup and identity recovery"
        onPress={() => router.push('/backup')}
        isLast
        />

        </SettingsSection>

        {/* ---------------- 7. ABOUT ---------------- */}
        <SettingsSection title="ABOUT">
        <SettingRow
            icon={<Info size={18} strokeWidth={2.1} color={tokens.highlight} />}
            title="About Aloha"
            description="What Aloha is and how it works"
            onPress={() => setInfoModal('about')}
        />

        <SettingRow
            icon={
            <Database size={18} strokeWidth={2.1} color={tokens.highlight} />
            }
            title="Data & privacy"
            description="Where your information lives and travels"
            onPress={() => setInfoModal('data')}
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

    <AppearanceModal
        visible={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
        mode={mode}
        onSelectMode={setMode}
        selectedSeason={seasonalTheme}
        onSelectSeason={setSeasonalTheme}
        tokens={tokens}
    />

    <SettingsInfoModal
      visible={infoModal === 'privacy'}
      onClose={() => setInfoModal(null)}
      title="Privacy controls"
      subtitle="A clear look at the information Aloha uses and shares."
      tokens={tokens}
      sections={[
        {
          heading: 'Profile information',
          body: 'Aloha stores your display name, permanent username, and avatar seed on this device. Your display name and public identity details may be shown to people you connect with.',
        },
        {
          heading: 'Friends and connection activity',
          body: 'When you use friend features, Aloha processes the identifiers and request information needed to find, request, and maintain connections. Presence and poke events may also be sent so the relevant friend can see that activity.',
        },
        {
          heading: 'Device and network information',
          body: 'Aloha uses its device identity and connection details to register with the relay and route activity to the right peer. Network services necessarily receive connection metadata such as IP address and timing.',
        },
        {
          heading: 'Your choices',
          body: 'The presence visibility control is currently a local UI toggle; it is not yet connected to persisted presence settings or relay behavior. This screen explains data flows and does not provide per-friend permission switches.',
        },
      ]}
    />
    <SettingsInfoModal
      visible={infoModal === 'about'}
      onClose={() => setInfoModal(null)}
      title="About Aloha"
      subtitle="A personal space for journaling, connection, and everyday moments."
      tokens={tokens}
      sections={[
        {
          heading: 'A space that stays personal',
          body: 'Aloha brings together your diary, daily history, profile, and friend connections in one place.',
        },
        {
          heading: 'Your identity',
          body: 'Your permanent Aloha username is tied to your device cryptographic identity. Your display name can change without changing that identity or your Blobatar.',
        },
        {
          heading: 'Backup and recovery',
          body: 'You can create an encrypted backup and restore your Aloha data with your recovery phrase. Keep that phrase private: anyone who obtains it may be able to recover your backup.',
        },
        {
          heading: 'Version',
          body: 'Aloha 0.1.0',
        },
      ]}
    />
    <SettingsInfoModal
      visible={infoModal === 'data'}
      onClose={() => setInfoModal(null)}
      title="Data & privacy"
      subtitle="What is stored locally, what leaves your device, and how backup works."
      tokens={tokens}
      sections={[
        {
          heading: 'Stored on your device',
          body: 'Your profile, diary entries, daily history, preferences, friend records, and cryptographic identity material are maintained locally. Private identity keys are kept in secure device storage.',
        },
        {
        heading: 'Sent for connection features',
        body: 'When you use online features, Aloha sends the identifiers, friend-request events, and presence events needed for those features. Relay infrastructure can observe connection and routing metadata. Private keys and shared secrets are not sent to the relay.',
        },
        {
          heading: 'Encrypted backup',
          body: 'Aloha encrypts backup data before uploading it. The backup service stores encrypted backup content; your recovery phrase is used locally to derive recovery material and is not uploaded as part of the backup.',
        },
        {
          heading: 'Restore behavior',
          body: 'Restoring a backup replaces the corresponding local Aloha data on the device. Make sure you trust the device and keep your recovery phrase somewhere private.',
        },
        {
          heading: 'A note about network services',
          body: 'Aloha relies on network infrastructure for relay and backup features. Those services may process operational metadata needed to provide connectivity, even when the content itself is encrypted.',
        },
      ]}
    />

    <Modal
        visible={profileOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setProfileOpen(false)}
        >
        <View
            style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.68)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 22,
            }}
        >
            <View
            style={{
                width: '100%',
                maxWidth: 420,
                borderRadius: 26,
                padding: 22,
                backgroundColor: tokens.surface,
                borderWidth: 1,
                borderColor: tokens.borderMuted,
                borderBottomWidth: 4,
                borderBottomColor: adjustColor(tokens.surface, -12),
            }}
            >
            <View
                style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                }}
            >
                <Text
                style={{
                    color: tokens.textPrimary,
                    fontSize: 21,
                    fontFamily: fonts.bold,
                }}
                >
                Your profile
                </Text>

                <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close profile editor"
                onPress={() => setProfileOpen(false)}
                hitSlop={10}
                >
                <X size={21} color={tokens.textPrimary} />
                </Pressable>
            </View>

            <View style={{ alignItems: 'center', marginVertical: 24 }}>
                <BlobatarAvatar
                name={profile?.avatarSeed ?? profileUsername}
                size={88}
                />

                <Text
                style={{
                    color: tokens.textPrimary,
                    fontFamily: fonts.bold,
                    fontSize: 17,
                    marginTop: 12,
                }}
                >
                {profileName.trim() || 'Your nickname'}
                </Text>
            </View>

            <Text
                style={{
                color: tokens.textPrimary,
                fontFamily: fonts.bold,
                fontSize: 12,
                marginBottom: 7,
                }}
            >
                DISPLAY NAME
            </Text>

            <TextInput
                value={profileName}
                onChangeText={(value) => {
                setProfileName(value);
                setProfileError('');
                }}
                placeholder="Your nickname"
                placeholderTextColor={tokens.borderMuted}
                maxLength={24}
                autoCapitalize="words"
                autoCorrect={false}
                style={{
                minHeight: 52,
                paddingHorizontal: 15,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: tokens.borderMuted,
                backgroundColor: adjustColor(tokens.surface, -5),
                color: tokens.textPrimary,
                fontFamily: fonts.semibold,
                fontSize: 16,
                }}
            />

            <Text
                style={{
                color: tokens.textPrimary,
                fontFamily: fonts.bold,
                fontSize: 12,
                marginTop: 20,
                marginBottom: 7,
                }}
            >
                PERMANENT ALOHA USERNAME
            </Text>

            <View
                style={{
                minHeight: 48,
                justifyContent: 'center',
                paddingHorizontal: 14,
                borderRadius: 14,
                backgroundColor: adjustColor(tokens.surface, -7),
                borderWidth: 1,
                borderColor: tokens.borderMuted,
                }}
            >
                <Text
                selectable
                style={{
                    color: tokens.borderMuted,
                    fontFamily: fonts.semibold,
                    fontSize: 12,
                }}
                >
                {profileUsername}
                </Text>
            </View>

            <Text
                style={{
                color: tokens.borderMuted,
                fontFamily: fonts.medium,
                fontSize: 11,
                lineHeight: 16,
                marginTop: 8,
                }}
            >
                This username is permanent and cannot be changed.
                Your character stays the same when you change your nickname.
            </Text>

            {!!profileError && (
                <Text
                accessibilityRole="alert"
                style={{
                    color: '#C65A5A',
                    fontFamily: fonts.semibold,
                    fontSize: 12,
                    marginTop: 12,
                }}
                >
                {profileError}
                </Text>
            )}

            <Pressable
                accessibilityRole="button"
                disabled={profileSaving}
                onPress={saveProfileChanges}
                style={{
                minHeight: 52,
                marginTop: 22,
                borderRadius: 16,
                backgroundColor: tokens.action,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: profileSaving ? 0.65 : 1,
                }}
            >
                <Text
                style={{
                    color: tokens.textPrimary,
                    fontFamily: fonts.bold,
                    fontSize: 15,
                }}
                >
                {profileSaving ? 'Saving...' : 'Save changes'}
                </Text>
            </Pressable>
            </View>
        </View>
        </Modal>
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
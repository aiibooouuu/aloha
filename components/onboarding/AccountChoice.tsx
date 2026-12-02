
import React from 'react';
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { ArrowRight, ShieldCheck, Sparkles, UserRoundPlus } from 'lucide-react-native';

import { fonts } from '@/constants/theme';
import {
  BLACK,
  C,
  WHITE,
} from '@/components/onboarding/shared';
import {
  Clay,
  HeroBackground,
  Logo,
  logoHeight,
} from '@/components/onboarding/Clay';

type AccountChoiceProps = {
  onCreateAccount: () => void;
  onRestoreAccount: () => void;
};

const INK_BORDER = '#3B2F2A';
const INK_DARK = '#3B2F2A';
const INK_MUTED = '#7A6258';

const SHEET_BG = '#E8D8CE';
const SHEET_HANDLE = '#B98F88';

const CHIP_BG = '#FBF7F4';
const CHIP_EDGE = '#B98F88';

const CTA_ACTIVE = '#3B2F2A';
const CTA_EDGE = '#160C06';

export default function AccountChoice({
  onCreateAccount,
  onRestoreAccount,
}: AccountChoiceProps) {
  const { width, height } = useWindowDimensions();

  const top = 52;
  const logoTop = top + logoHeight(width) + 24;

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />

      <HeroBackground width={width} height={height} />

      <View style={styles.hero}>
        <View style={[styles.logo, { top }]}>
          <Logo width={width} />
        </View>

        <View style={[styles.heroContent, { top: logoTop }]}>
          <View style={styles.sparkle}>
            <Sparkles size={19} color={WHITE} strokeWidth={2.2} />
          </View>

          <Text style={styles.heroTitle}>
            your aloha{'\n'}journey starts here
          </Text>

          <Text style={styles.heroSubtitle}>
            A little space for you and your people.
          </Text>
        </View>
      </View>

      <View style={styles.sheet}>
        <View style={styles.pullTab} />

        <View style={styles.kicker}>
          <Text style={styles.kickerText}>LET'S GET STARTED</Text>
          <Sparkles size={12} color={INK_DARK} strokeWidth={2.5} />
        </View>

        <Text style={styles.title}>
          have we met before?
        </Text>

        <Text style={styles.description}>
          Choose how you'd like to continue with Aloha.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a new Aloha account"
          onPress={onCreateAccount}
          style={({ pressed }) => [
            styles.optionWrap,
            pressed && styles.pressed,
          ]}
        >
          <Clay
            color={CTA_ACTIVE}
            radius={25}
            depth="raised"
            edgeColor={CTA_EDGE}
            contentStyle={styles.option}
          >
            <View style={styles.iconBoxPrimary}>
              <UserRoundPlus
                size={23}
                color={WHITE}
                strokeWidth={2.2}
              />
            </View>

            <View style={styles.optionText}>
              <Text style={styles.primaryTitle}>
                I'm new to Aloha
              </Text>
              <Text style={styles.primaryDescription}>
                Create a fresh identity and set up your profile.
              </Text>
            </View>

            <View style={styles.arrowPrimary}>
              <ArrowRight size={17} color={WHITE} strokeWidth={2.5} />
            </View>
          </Clay>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Restore an existing Aloha account"
          onPress={onRestoreAccount}
          style={({ pressed }) => [
            styles.optionWrap,
            pressed && styles.pressed,
          ]}
        >
          <Clay
            color={CHIP_BG}
            radius={25}
            depth="raised"
            edgeColor={CHIP_EDGE}
            contentStyle={styles.option}
          >
            <View style={styles.iconBoxSecondary}>
              <ShieldCheck
                size={23}
                color={INK_DARK}
                strokeWidth={2.2}
              />
            </View>

            <View style={styles.optionText}>
              <Text style={styles.secondaryTitle}>
                I already have an account
              </Text>
              <Text style={styles.secondaryDescription}>
                Restore your identity using your 12-word recovery phrase.
              </Text>
            </View>

            <View style={styles.arrowSecondary}>
              <ArrowRight size={17} color={INK_DARK} strokeWidth={2.5} />
            </View>
          </Clay>
        </Pressable>

        <View style={styles.footer}>
          <ShieldCheck size={14} color={INK_MUTED} strokeWidth={2.2} />
          <Text style={styles.footerText}>
            Your identity and private keys stay yours.
          </Text>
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

  hero: {
    flex: 1,
    minHeight: 250,
    position: 'relative',
  },

  logo: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  heroContent: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },

  sparkle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(251, 247, 244, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 247, 244, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  heroTitle: {
    color: WHITE,
    fontFamily: fonts.bold,
    fontSize: 27,
    lineHeight: 32,
    letterSpacing: -0.7,
    textAlign: 'center',
  },

  heroSubtitle: {
    color: 'rgba(251, 247, 244, 0.78)',
    fontFamily: fonts.medium,
    fontSize: 13.5,
    marginTop: 9,
    textAlign: 'center',
  },

  sheet: {
    backgroundColor: SHEET_BG,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderTopWidth: 3.5,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: INK_BORDER,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 30,
    shadowColor: BLACK,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 14,
  },

  pullTab: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: SHEET_HANDLE,
    alignSelf: 'center',
    marginBottom: 15,
  },

  kicker: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DFC9BC',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CHIP_EDGE,
    marginBottom: 9,
  },

  kickerText: {
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 0.5,
  },

  title: {
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.7,
    textAlign: 'center',
  },

  description: {
    color: INK_MUTED,
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 20,
  },

  optionWrap: {
    marginBottom: 13,
  },

  option: {
    minHeight: 91,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },

  pressed: {
    transform: [{ translateY: 2 }],
  },

  iconBoxPrimary: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: 'rgba(251, 247, 244, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconBoxSecondary: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: '#E8D8CE',
    alignItems: 'center',
    justifyContent: 'center',
  },

  optionText: {
    flex: 1,
    gap: 4,
  },

  primaryTitle: {
    color: WHITE,
    fontFamily: fonts.bold,
    fontSize: 15.5,
  },

  primaryDescription: {
    color: 'rgba(251, 247, 244, 0.78)',
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
  },

  secondaryTitle: {
    color: INK_DARK,
    fontFamily: fonts.bold,
    fontSize: 14.5,
  },

  secondaryDescription: {
    color: INK_MUTED,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
  },

  arrowPrimary: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: 'rgba(251, 247, 244, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  arrowSecondary: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: '#E8D8CE',
    alignItems: 'center',
    justifyContent: 'center',
  },

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },

  footerText: {
    color: INK_MUTED,
    fontFamily: fonts.medium,
    fontSize: 12,
    textAlign: 'center',
  },
});

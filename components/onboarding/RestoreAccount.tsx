
import React, { useState } from 'react';
import {
ActivityIndicator,
KeyboardAvoidingView,
Platform,
Pressable,
ScrollView,
StatusBar,
StyleSheet,
Text,
TextInput,
View,
} from 'react-native';
import {
ArrowLeft,
ArrowRight,
Download,
KeyRound,
ShieldCheck,
TriangleAlert,
} from 'lucide-react-native';

import { fonts } from '@/constants/theme';
import { BLACK, C, WHITE } from '@/components/onboarding/shared';
import {
Clay,
HeroBackground,
Logo,
logoHeight,
} from '@/components/onboarding/Clay';

import { restoreBackup } from '@/services/backupRestoreCoordinator';
import { authenticateRestoredDevice } from '@/services/authService';

type RestoreAccountProps = {
onBack: () => void;
onComplete: () => void;
};

function normalizePhrase(value: string) {
return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function RestoreAccount({
onBack,
onComplete,
}: RestoreAccountProps) {
const [phrase, setPhrase] = useState('');
const [isRestoring, setIsRestoring] = useState(false);
const [isAuthenticating, setIsAuthenticating] = useState(false);
const [error, setError] = useState('');
const [restored, setRestored] = useState(false);

const handleRestore = async () => {
    setError('');

    const normalizedPhrase = normalizePhrase(phrase);

    if (normalizedPhrase.split(' ').length !== 12) {
    setError('Please enter all 12 words of your recovery phrase.');
    return;
    }

    setIsRestoring(true);

    try {
    const result = await restoreBackup(normalizedPhrase);

    setPhrase('');
    setRestored(true);

    if (result.authenticated) {
        onComplete();
    } else {
        setError(
        'Your data has been restored, but server authentication is pending. Check your connection and retry.',
        );
    }
    } catch (err) {
    setError(
        err instanceof Error
        ? err.message
        : 'Recovery failed. Check your phrase and try again.',
    );
    } finally {
    setIsRestoring(false);
    }
};

const handleAuthenticationRetry = async () => {
    setError('');
    setIsAuthenticating(true);

    try {
    await authenticateRestoredDevice();
    onComplete();
    } catch (err) {
    setError(
        err instanceof Error
        ? err.message
        : 'Could not authenticate your recovered identity.',
    );
    } finally {
    setIsAuthenticating(false);
    }
};

const words = normalizePhrase(phrase)
    .split(' ')
    .filter(Boolean);

const canRestore =
    words.length === 12 && !isRestoring && !restored;

return (
    <View style={styles.screen}>
    <StatusBar barStyle="light-content" />

    <HeroBackground width={390} height={850} />

    <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
        <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        >
        <View style={styles.hero}>
            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            style={styles.backButton}
            disabled={isRestoring || isAuthenticating}
            >
            <ArrowLeft size={20} color={WHITE} />
            </Pressable>

            <View style={styles.logo}>
            <Logo width={390} />
            </View>
        </View>

        <View style={styles.sheet}>
            <View style={styles.pullTab} />

            <View style={styles.kicker}>
            <ShieldCheck size={13} color={C.text} />
            <Text style={styles.kickerText}>
                WELCOME BACK
            </Text>
            </View>

            <View style={styles.heroIcon}>
            <KeyRound size={26} color={C.text} />
            </View>

            <Text style={styles.title}>
            your identity, restored.
            </Text>

            <Text style={styles.description}>
            Enter the 12 words you saved when you first secured
            your Aloha account.
            </Text>

            {!restored ? (
            <>
                <View style={styles.notice}>
                <TriangleAlert
                    size={17}
                    color={C.text}
                />
                <Text style={styles.noticeText}>
                    Make sure you enter the words in the correct
                    order. Your recovery phrase never leaves
                    your device.
                </Text>
                </View>

                <Text style={styles.inputLabel}>
                YOUR 12-WORD RECOVERY PHRASE
                </Text>

                <TextInput
                value={phrase}
                onChangeText={(value) => {
                    setPhrase(value);
                    setError('');
                }}
                placeholder="word one, word two, word three..."
                placeholderTextColor="#9A7E72"
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                editable={!isRestoring}
                style={styles.input}
                textAlignVertical="top"
                accessibilityLabel="12-word recovery phrase"
                />

                <Text style={styles.wordCount}>
                {words.length} / 12 words
                </Text>

                {!!error && (
                <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                </Text>
                )}

                <Pressable
                accessibilityRole="button"
                disabled={!canRestore}
                onPress={handleRestore}
                style={({ pressed }) => [
                    styles.primaryButton,
                    (!canRestore || pressed) && {
                    opacity: canRestore ? 0.85 : 0.5,
                    },
                ]}
                >
                {isRestoring ? (
                    <ActivityIndicator color={WHITE} />
                ) : (
                    <>
                    <Download size={18} color={WHITE} />
                    <Text style={styles.primaryButtonText}>
                        Restore my Aloha identity
                    </Text>
                    <ArrowRight size={17} color={WHITE} />
                    </>
                )}
                </Pressable>
            </>
            ) : (
            <>
                <View style={styles.successCard}>
                <ShieldCheck size={25} color="#477B50" />
                <Text style={styles.successTitle}>
                    Your data has been recovered
                </Text>
                <Text style={styles.successDescription}>
                    Your original identity and local data have
                    been restored. One final authentication
                    step is needed.
                </Text>
                </View>

                {!!error && (
                <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                </Text>
                )}

                <Pressable
                accessibilityRole="button"
                disabled={isAuthenticating}
                onPress={handleAuthenticationRetry}
                style={styles.primaryButton}
                >
                {isAuthenticating ? (
                    <ActivityIndicator color={WHITE} />
                ) : (
                    <>
                    <ShieldCheck size={18} color={WHITE} />
                    <Text style={styles.primaryButtonText}>
                        Finish sign in
                    </Text>
                    <ArrowRight size={17} color={WHITE} />
                    </>
                )}
                </Pressable>
            </>
            )}

            <View style={styles.footer}>
            <ShieldCheck size={14} color={C.text} />
            <Text style={styles.footerText}>
                Your original Aloha identity stays yours.
            </Text>
            </View>
        </View>
        </ScrollView>
    </KeyboardAvoidingView>
    </View>
);
}

const styles = StyleSheet.create({
flex: {
    flex: 1,
},

screen: {
    flex: 1,
    backgroundColor: C.hero,
},

scrollContent: {
    flexGrow: 1,
},

hero: {
    height: 255,
    position: 'relative',
    alignItems: 'center',
},

backButton: {
    position: 'absolute',
    left: 24,
    top: 48,
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(251,247,244,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(251,247,244,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
},

logo: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    alignItems: 'center',
},

sheet: {
    flex: 1,
    backgroundColor: '#E8D8CE',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderTopWidth: 3.5,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: '#3B2F2A',
    paddingHorizontal: 24,
    paddingTop: 13,
    paddingBottom: 32,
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
    backgroundColor: '#B98F88',
    alignSelf: 'center',
    marginBottom: 17,
},

kicker: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DFC9BC',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B98F88',
},

kickerText: {
    color: '#3B2F2A',
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 0.5,
},

heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: '#DFC9BC',
    borderWidth: 1,
    borderColor: '#B98F88',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 17,
},

title: {
    color: '#3B2F2A',
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.7,
    textAlign: 'center',
    marginTop: 14,
},

description: {
    color: '#7A6258',
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 7,
    marginBottom: 20,
},

notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: 15,
    backgroundColor: '#DFC9BC',
    borderWidth: 1,
    borderColor: '#B98F88',
    marginBottom: 18,
},

noticeText: {
    flex: 1,
    color: '#3B2F2A',
    fontFamily: fonts.medium,
    fontSize: 11.5,
    lineHeight: 17,
},

inputLabel: {
    color: '#3B2F2A',
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1,
    marginBottom: 9,
},

input: {
    minHeight: 125,
    backgroundColor: '#FBF7F4',
    borderWidth: 1.5,
    borderColor: '#B98F88',
    borderRadius: 18,
    padding: 15,
    color: '#3B2F2A',
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 22,
},

wordCount: {
    color: '#7A6258',
    fontFamily: fonts.medium,
    fontSize: 11,
    textAlign: 'right',
    marginTop: 7,
},

error: {
    color: '#A33F3F',
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
},

primaryButton: {
    minHeight: 55,
    borderRadius: 18,
    backgroundColor: '#3B2F2A',
    borderWidth: 1,
    borderColor: '#160C06',
    borderBottomWidth: 3.5,
    paddingHorizontal: 15,
    marginTop: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
},

primaryButtonText: {
    color: WHITE,
    fontFamily: fonts.bold,
    fontSize: 13,
    flex: 1,
    textAlign: 'center',
},

successCard: {
    backgroundColor: '#D5E4D2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#8EAD88',
    padding: 18,
    alignItems: 'center',
    gap: 9,
},

successTitle: {
    color: '#345B38',
    fontFamily: fonts.bold,
    fontSize: 16,
},

successDescription: {
    color: '#49684B',
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
},

footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 22,
},

footerText: {
    color: '#7A6258',
    fontFamily: fonts.medium,
    fontSize: 11.5,
},
});

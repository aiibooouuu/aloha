
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
ActivityIndicator,
Alert,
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
Check,
CheckCircle2,
ChevronRight,
Cloud,
CloudUpload,
Copy,
Download,
KeyRound,
LockKeyhole,
RefreshCw,
ShieldCheck,
Smartphone,
Sparkles,
TriangleAlert,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { useTheme } from '@/contexts/theme-context';
import { type ThemeTokens, fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';

import {
generateRecoveryPhrase,
completeBackupSetup,
} from '@/services/backupSetupService';
import { syncBackup } from '@/services/backupSyncService';
import { restoreBackup } from '@/services/backupRestoreCoordinator';

import {
hasBackupEncryptionKey,
hasRecoverySigningPrivateKey,
} from '@/storage/backupKeyStorage';

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

type ScreenMode = 'loading' | 'setup' | 'configured';

function normalizePhrase(value: string): string {
return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function ClayCard({
children,
tokens,
style,
}: {
children: React.ReactNode;
tokens: ThemeTokens;
style?: object;
}) {
return (
    <View
    style={[
        styles.card,
        {
        backgroundColor: tokens.surface,
        borderColor: tokens.borderMuted,
        borderTopColor: adjustColor(tokens.surface, 8),
        borderBottomColor: adjustColor(tokens.surface, -8),
        },
        style,
    ]}
    >
    {children}
    </View>
);
}

function PrimaryButton({
label,
onPress,
loading = false,
disabled = false,
tokens,
icon,
}: {
label: string;
onPress: () => void;
loading?: boolean;
disabled?: boolean;
tokens: ThemeTokens;
icon?: React.ReactNode;
}) {
return (
    <Pressable
    accessibilityRole="button"
    disabled={disabled || loading}
    onPress={onPress}
    style={({ pressed }) => [
        styles.primaryButton,
        {
        backgroundColor: tokens.action,
        borderColor: adjustColor(tokens.action, -15),
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
    ]}
    >
    {loading ? (
        <ActivityIndicator color={tokens.textPrimary} size="small" />
    ) : (
        <>
        {icon}
        <Text
            style={[
            styles.primaryButtonText,
            { color: tokens.textPrimary },
            ]}
        >
            {label}
        </Text>
        </>
    )}
    </Pressable>
);
}

function SectionHeading({
title,
tokens,
}: {
title: string;
tokens: ThemeTokens;
}) {
return (
    <Text style={[styles.sectionHeading, { color: tokens.highlight }]}>
    {title}
    </Text>
);
}

/* -------------------------------------------------------------------------- */
/*  Backup Screen                                                              */
/* -------------------------------------------------------------------------- */

export default function BackupScreen() {
const router = useRouter();
const { tokens } = useTheme();

const screenStyles = useMemo(() => createStyles(tokens), [tokens]);

const [screenMode, setScreenMode] = useState<ScreenMode>('loading');
const [hasLocalKeys, setHasLocalKeys] = useState(false);

const [recoveryPhrase, setRecoveryPhrase] = useState('');
const [confirmationPhrase, setConfirmationPhrase] = useState('');
const [restorePhrase, setRestorePhrase] = useState('');

const [showPhrase, setShowPhrase] = useState(false);
const [isSettingUp, setIsSettingUp] = useState(false);
const [isSyncing, setIsSyncing] = useState(false);
const [isRestoring, setIsRestoring] = useState(false);

const [setupError, setSetupError] = useState('');
const [restoreError, setRestoreError] = useState('');
const [syncMessage, setSyncMessage] = useState('');
const [syncError, setSyncError] = useState('');
const [lastBackupVersion, setLastBackupVersion] = useState<number | null>(
    null,
);

const inspectLocalSetup = useCallback(async () => {
    try {
    const [encryptionKeyExists, signingKeyExists] = await Promise.all([
        hasBackupEncryptionKey(),
        hasRecoverySigningPrivateKey(),
    ]);

    const configured = encryptionKeyExists && signingKeyExists;
    const partial = encryptionKeyExists || signingKeyExists;

    setHasLocalKeys(configured);

    // A partial setup needs the original phrase to safely complete.
    // Do not generate a new phrase over existing keys.
    setScreenMode(configured || partial ? 'configured' : 'setup');
    } catch {
    setScreenMode('setup');
    setSetupError('Could not inspect local backup settings.');
    }
}, []);

useEffect(() => {
    inspectLocalSetup();
}, [inspectLocalSetup]);

const handleGeneratePhrase = () => {
    setSetupError('');
    setConfirmationPhrase('');
    setShowPhrase(false);
    setRecoveryPhrase(generateRecoveryPhrase());
};

const handleCompleteSetup = async () => {
    setSetupError('');

    if (!recoveryPhrase) {
    setSetupError('Generate your recovery phrase first.');
    return;
    }

    if (
    normalizePhrase(confirmationPhrase) !==
    normalizePhrase(recoveryPhrase)
    ) {
    setSetupError('The confirmation phrase does not match.');
    return;
    }

    setIsSettingUp(true);

    try {
    await completeBackupSetup(recoveryPhrase);

    setHasLocalKeys(true);
    setScreenMode('configured');
    setRecoveryPhrase('');
    setConfirmationPhrase('');
    setShowPhrase(false);

    // Setup and backup upload are separate operations.
    // A failed upload must not undo a successful recovery setup.
    await handleSync();
    } catch (error) {
    setSetupError(
        error instanceof Error
        ? error.message
        : 'Backup setup could not be completed. Please try again.',
    );
    } finally {
    setIsSettingUp(false);
    }
};

const handleSync = async () => {
    setSyncError('');
    setSyncMessage('');
    setIsSyncing(true);

    try {
    const result = await syncBackup();

    setLastBackupVersion(result.version);
    setSyncMessage(`Backup synced successfully · Version ${result.version}`);
    } catch (error) {
    setSyncError(
        error instanceof Error
        ? error.message
        : 'Could not synchronize your backup.',
    );
    } finally {
    setIsSyncing(false);
    }
};

const handleRestore = async () => {
    setRestoreError('');

    const phrase = normalizePhrase(restorePhrase);

    if (phrase.split(' ').length !== 12) {
    setRestoreError('Enter all 12 words of your recovery phrase.');
    return;
    }

    setIsRestoring(true);

    try {
    const result = await restoreBackup(phrase);

    setRestorePhrase('');

    if (result.authenticated) {
        Alert.alert(
        'Backup restored',
        'Your identity and local data have been restored successfully.',
        [
            {
            text: 'Continue',
            onPress: () => router.replace('/(tabs)'),
            },
        ],
        );
    } else {
        Alert.alert(
        'Data restored',
        'Your local backup has been restored, but signing in to the server is still pending. You can retry authentication after checking your connection.',
        [{ text: 'OK' }],
        );
    }
    } catch (error) {
    setRestoreError(
        error instanceof Error
        ? error.message
        : 'Backup restoration failed. Check your phrase and try again.',
    );
    } finally {
    setIsRestoring(false);
    }
};

const words = recoveryPhrase ? recoveryPhrase.split(' ') : [];

return (
    <SafeAreaView style={screenStyles.safeArea}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
        style={[
            styles.backgroundOrb,
            {
            backgroundColor: adjustColor(tokens.action, 8),
            opacity: 0.08,
            },
        ]}
        />
    </View>

    <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
        <ScrollView
        contentContainerStyle={screenStyles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        >
        {/* Header */}
        <View style={styles.header}>
            <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[
                styles.backButton,
                {
                backgroundColor: tokens.surface,
                borderColor: tokens.borderMuted,
                },
            ]}
            >
            <ArrowLeft size={19} color={tokens.textPrimary} />
            </Pressable>

            <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: tokens.highlight }]}>
                YOUR DATA
            </Text>
            <Text style={[styles.title, { color: tokens.textPrimary }]}>
                Backup & restore
            </Text>
            </View>

            <View
            style={[
                styles.headerIcon,
                {
                backgroundColor: tokens.surface,
                borderColor: tokens.borderMuted,
                },
            ]}
            >
            <ShieldCheck size={20} color={tokens.action} />
            </View>
        </View>

        {/* Intro */}
        <ClayCard tokens={tokens} style={styles.introCard}>
            <View
            style={[
                styles.heroIcon,
                { backgroundColor: adjustColor(tokens.surface, -6) },
            ]}
            >
            <LockKeyhole size={25} color={tokens.action} />
            </View>

            <Text style={[styles.heroTitle, { color: tokens.textPrimary }]}>
            Your identity. Your keys.
            </Text>

            <Text
            style={[styles.heroDescription, { color: tokens.borderMuted }]}
            >
            Keep an encrypted copy of your Aloha data. Your recovery phrase
            stays with you and is never uploaded to our servers.
            </Text>

            <View style={styles.featureRow}>
            <View style={styles.featureItem}>
                <ShieldCheck size={15} color={tokens.action} />
                <Text
                style={[styles.featureText, { color: tokens.textPrimary }]}
                >
                Encrypted
                </Text>
            </View>

            <View style={styles.featureItem}>
                <Smartphone size={15} color={tokens.action} />
                <Text
                style={[styles.featureText, { color: tokens.textPrimary }]}
                >
                Device recovery
                </Text>
            </View>
            </View>
        </ClayCard>

        {screenMode === 'loading' ? (
            <View style={styles.loadingContainer}>
            <ActivityIndicator color={tokens.action} />
            <Text
                style={[styles.mutedText, { color: tokens.borderMuted }]}
            >
                Checking backup settings…
            </Text>
            </View>
        ) : (
            <>
            {/* Setup */}
            {screenMode === 'setup' && (
                <>
                <SectionHeading title="SET UP RECOVERY" tokens={tokens} />

                <ClayCard tokens={tokens}>
                    <View style={styles.cardHeading}>
                    <View
                        style={[
                        styles.smallIcon,
                        { backgroundColor: adjustColor(tokens.surface, -6) },
                        ]}
                    >
                        <KeyRound size={18} color={tokens.action} />
                    </View>

                    <View style={styles.cardHeadingCopy}>
                        <Text
                        style={[
                            styles.cardTitle,
                            { color: tokens.textPrimary },
                        ]}
                        >
                        Create your recovery phrase
                        </Text>
                        <Text
                        style={[
                            styles.cardDescription,
                            { color: tokens.borderMuted },
                        ]}
                        >
                        A unique set of 12 words protects your backup.
                        </Text>
                    </View>
                    </View>

                    {!recoveryPhrase ? (
                    <>
                        <View
                        style={[
                            styles.notice,
                            {
                            backgroundColor: adjustColor(tokens.surface, -5),
                            borderColor: tokens.borderMuted,
                            },
                        ]}
                        >
                        <TriangleAlert
                            size={17}
                            color={tokens.highlight}
                        />
                        <Text
                            style={[
                            styles.noticeText,
                            { color: tokens.textPrimary },
                            ]}
                        >
                            Write down your phrase and keep it somewhere
                            private. Anyone with these words may be able to
                            recover your backup.
                        </Text>
                        </View>

                        <PrimaryButton
                        label="Generate recovery phrase"
                        onPress={handleGeneratePhrase}
                        tokens={tokens}
                        icon={
                            <Sparkles
                            size={17}
                            color={tokens.textPrimary}
                            />
                        }
                        />
                    </>
                    ) : (
                    <>
                        <View style={styles.phraseHeader}>
                        <Text
                            style={[
                            styles.phraseLabel,
                            { color: tokens.highlight },
                            ]}
                        >
                            YOUR 12 WORDS
                        </Text>

                        <Pressable
                            onPress={() => setShowPhrase((value) => !value)}
                            accessibilityRole="button"
                        >
                            <Text
                            style={[
                                styles.showHideText,
                                { color: tokens.action },
                            ]}
                            >
                            {showPhrase ? 'Hide phrase' : 'Show phrase'}
                            </Text>
                        </Pressable>
                        </View>

                        <View style={styles.wordGrid}>
                        {words.map((word, index) => (
                            <View
                            key={`${index}-${word}`}
                            style={[
                                styles.wordCell,
                                {
                                backgroundColor: adjustColor(
                                    tokens.surface,
                                    -5,
                                ),
                                borderColor: tokens.borderMuted,
                                },
                            ]}
                            >
                            <Text
                                style={[
                                styles.wordNumber,
                                { color: tokens.borderMuted },
                                ]}
                            >
                                {String(index + 1).padStart(2, '0')}
                            </Text>

                            <Text
                                style={[
                                styles.wordText,
                                { color: tokens.textPrimary },
                                ]}
                            >
                                {showPhrase ? word : '••••••'}
                            </Text>
                            </View>
                        ))}
                        </View>

                        <View
                        style={[
                            styles.notice,
                            {
                            backgroundColor: adjustColor(tokens.surface, -5),
                            borderColor: tokens.borderMuted,
                            },
                        ]}
                        >
                        <ShieldCheck size={17} color={tokens.action} />
                        <Text
                            style={[
                            styles.noticeText,
                            { color: tokens.textPrimary },
                            ]}
                        >
                            This phrase is generated on your device. Do not
                            share it with anyone or store it in screenshots.
                        </Text>
                        </View>

                        <Text
                        style={[
                            styles.inputLabel,
                            { color: tokens.textPrimary },
                        ]}
                        >
                        Confirm your recovery phrase
                        </Text>

                        <TextInput
                        value={confirmationPhrase}
                        onChangeText={setConfirmationPhrase}
                        placeholder="Enter all 12 words in order"
                        placeholderTextColor={tokens.borderMuted}
                        multiline
                        autoCapitalize="none"
                        autoCorrect={false}
                        spellCheck={false}
                        style={[
                            styles.textInput,
                            {
                            color: tokens.textPrimary,
                            backgroundColor: adjustColor(tokens.surface, -5),
                            borderColor: tokens.borderMuted,
                            },
                        ]}
                        />

                        {setupError ? (
                        <Text style={styles.errorText}>{setupError}</Text>
                        ) : null}

                        <PrimaryButton
                        label="Confirm & secure backup"
                        onPress={handleCompleteSetup}
                        loading={isSettingUp}
                        tokens={tokens}
                        icon={
                            <Check size={17} color={tokens.textPrimary} />
                        }
                        />

                        <Pressable
                        onPress={() => {
                            setRecoveryPhrase('');
                            setConfirmationPhrase('');
                            setSetupError('');
                            setShowPhrase(false);
                        }}
                        disabled={isSettingUp}
                        style={styles.secondaryAction}
                        >
                        <Text
                            style={[
                            styles.secondaryActionText,
                            { color: tokens.borderMuted },
                            ]}
                        >
                            Discard phrase and start again
                        </Text>
                        </Pressable>
                    </>
                    )}
                </ClayCard>
                </>
            )}

            {/* Configured / partial setup */}
            {screenMode === 'configured' && (
                <>
                <SectionHeading title="BACKUP STATUS" tokens={tokens} />

                <ClayCard tokens={tokens}>
                    <View style={styles.statusHeader}>
                    <View
                        style={[
                        styles.statusIcon,
                        {
                            backgroundColor: adjustColor(tokens.surface, -6),
                        },
                        ]}
                    >
                        <CheckCircle2 size={23} color={tokens.action} />
                    </View>

                    <View style={styles.statusCopy}>
                        <Text
                        style={[
                            styles.cardTitle,
                            { color: tokens.textPrimary },
                        ]}
                        >
                        {hasLocalKeys
                            ? 'Recovery keys saved'
                            : 'Setup needs completion'}
                        </Text>
                        <Text
                        style={[
                            styles.cardDescription,
                            { color: tokens.borderMuted },
                        ]}
                        >
                        {hasLocalKeys
                            ? 'Your recovery keys are stored on this device.'
                            : 'Enter your original recovery phrase to finish registration.'}
                        </Text>
                    </View>
                    </View>

                    {!hasLocalKeys && (
                    <View style={styles.restoreForm}>
                        <Text
                        style={[
                            styles.inputLabel,
                            { color: tokens.textPrimary },
                        ]}
                        >
                        Original recovery phrase
                        </Text>

                        <TextInput
                        value={confirmationPhrase}
                        onChangeText={setConfirmationPhrase}
                        placeholder="Enter your 12 words"
                        placeholderTextColor={tokens.borderMuted}
                        multiline
                        autoCapitalize="none"
                        autoCorrect={false}
                        spellCheck={false}
                        style={[
                            styles.textInput,
                            {
                            color: tokens.textPrimary,
                            backgroundColor: adjustColor(tokens.surface, -5),
                            borderColor: tokens.borderMuted,
                            },
                        ]}
                        />

                        {setupError ? (
                        <Text style={styles.errorText}>{setupError}</Text>
                        ) : null}

                        <PrimaryButton
                        label="Finish recovery setup"
                        onPress={async () => {
                            setSetupError('');
                            setIsSettingUp(true);

                            try {
                            await completeBackupSetup(confirmationPhrase);
                            setConfirmationPhrase('');
                            setHasLocalKeys(true);
                            await handleSync();
                            } catch (error) {
                            setSetupError(
                                error instanceof Error
                                ? error.message
                                : 'Could not finish recovery setup.',
                            );
                            } finally {
                            setIsSettingUp(false);
                            }
                        }}
                        loading={isSettingUp}
                        tokens={tokens}
                        icon={
                            <Check size={17} color={tokens.textPrimary} />
                        }
                        />
                    </View>
                    )}

                    <View
                    style={[
                        styles.divider,
                        { backgroundColor: tokens.borderMuted },
                    ]}
                    />

                    <View style={styles.syncHeading}>
                    <Cloud size={17} color={tokens.action} />
                    <Text
                        style={[
                        styles.syncTitle,
                        { color: tokens.textPrimary },
                        ]}
                    >
                        Encrypted cloud backup
                    </Text>
                    </View>

                    <Text
                    style={[
                        styles.cardDescription,
                        styles.syncDescription,
                        { color: tokens.borderMuted },
                    ]}
                    >
                    Your backup is encrypted before upload. The server stores
                    encrypted data, not your recovery phrase.
                    </Text>

                    {lastBackupVersion !== null && (
                    <Text
                        style={[
                        styles.syncSuccess,
                        { color: tokens.action },
                        ]}
                    >
                        Last successful sync · Version {lastBackupVersion}
                    </Text>
                    )}

                    {syncMessage ? (
                    <Text
                        style={[
                        styles.syncSuccess,
                        { color: tokens.action },
                        ]}
                    >
                        {syncMessage}
                    </Text>
                    ) : null}

                    {syncError ? (
                    <Text style={styles.errorText}>{syncError}</Text>
                    ) : null}

                    {hasLocalKeys && (
                    <PrimaryButton
                        label="Sync backup now"
                        onPress={handleSync}
                        loading={isSyncing}
                        tokens={tokens}
                        icon={
                        <CloudUpload
                            size={17}
                            color={tokens.textPrimary}
                        />
                        }
                    />
                    )}
                </ClayCard>
                </>
            )}

            {/* Restore */}
            <SectionHeading title="RESTORE ON THIS DEVICE" tokens={tokens} />

            <ClayCard tokens={tokens}>
                <View style={styles.cardHeading}>
                <View
                    style={[
                    styles.smallIcon,
                    { backgroundColor: adjustColor(tokens.surface, -6) },
                    ]}
                >
                    <Download size={18} color={tokens.action} />
                </View>

                <View style={styles.cardHeadingCopy}>
                    <Text
                    style={[
                        styles.cardTitle,
                        { color: tokens.textPrimary },
                    ]}
                    >
                    Recover your Aloha identity
                    </Text>
                    <Text
                    style={[
                        styles.cardDescription,
                        { color: tokens.borderMuted },
                    ]}
                    >
                    Use the 12-word phrase from your previous device.
                    </Text>
                </View>
                </View>

                <TextInput
                value={restorePhrase}
                onChangeText={setRestorePhrase}
                placeholder="Enter your 12-word recovery phrase"
                placeholderTextColor={tokens.borderMuted}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                style={[
                    styles.textInput,
                    {
                    color: tokens.textPrimary,
                    backgroundColor: adjustColor(tokens.surface, -5),
                    borderColor: tokens.borderMuted,
                    },
                ]}
                />

                {restoreError ? (
                <Text style={styles.errorText}>{restoreError}</Text>
                ) : null}

                <PrimaryButton
                label="Restore backup"
                onPress={handleRestore}
                loading={isRestoring}
                disabled={!restorePhrase.trim()}
                tokens={tokens}
                icon={
                    <RefreshCw size={17} color={tokens.textPrimary} />
                }
                />

                <Text
                style={[
                    styles.restoreFootnote,
                    { color: tokens.borderMuted },
                ]}
                >
                Restoring replaces the corresponding local Aloha data on
                this device. Make sure you have the correct recovery phrase.
                </Text>
            </ClayCard>

            {/* Privacy note */}
            <ClayCard tokens={tokens} style={styles.privacyCard}>
                <ShieldCheck size={19} color={tokens.action} />

                <View style={styles.privacyCopy}>
                <Text
                    style={[
                    styles.privacyTitle,
                    { color: tokens.textPrimary },
                    ]}
                >
                    Recovery stays in your hands
                </Text>
                <Text
                    style={[
                    styles.privacyDescription,
                    { color: tokens.borderMuted },
                    ]}
                >
                    Your phrase derives the encryption and recovery signing
                    keys locally. Never send it through messages or support
                    requests.
                </Text>
                </View>
            </ClayCard>
            </>
        )}
        </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
);
}

/* -------------------------------------------------------------------------- */
/*  Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
flex: {
    flex: 1,
},

backgroundOrb: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    top: -130,
    right: -100,
},

header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
},

backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginRight: 12,
},

headerCopy: {
    flex: 1,
},

eyebrow: {
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.5,
},

title: {
    fontSize: 23,
    fontFamily: fonts.bold,
    marginTop: 2,
},

headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
},

card: {
    borderRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 3.5,
    padding: 16,
    marginBottom: 8,
},

introCard: {
    alignItems: 'center',
    paddingVertical: 22,
    marginBottom: 26,
},

heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
},

heroTitle: {
    fontSize: 18,
    fontFamily: fonts.bold,
    textAlign: 'center',
},

heroDescription: {
    fontSize: 12,
    lineHeight: 19,
    fontFamily: fonts.medium,
    textAlign: 'center',
    marginTop: 7,
    maxWidth: 290,
},

featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginTop: 18,
},

featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
},

featureText: {
    fontSize: 10.5,
    fontFamily: fonts.semibold,
},

sectionHeading: {
    fontSize: 10.5,
    fontFamily: fonts.bold,
    letterSpacing: 1.4,
    marginBottom: 9,
    marginTop: 18,
},

cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
},

smallIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
},

cardHeadingCopy: {
    flex: 1,
    marginLeft: 12,
},

cardTitle: {
    fontSize: 14,
    fontFamily: fonts.bold,
},

cardDescription: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fonts.medium,
    marginTop: 3,
},

notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
},

noticeText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    fontFamily: fonts.medium,
},

primaryButton: {
    minHeight: 48,
    borderRadius: 15,
    borderWidth: 1,
    borderBottomWidth: 3,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 12,
},

primaryButtonText: {
    fontSize: 12.5,
    fontFamily: fonts.bold,
},

phraseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 11,
},

phraseLabel: {
    fontSize: 10,
    fontFamily: fonts.bold,
    letterSpacing: 1.2,
},

showHideText: {
    fontSize: 11,
    fontFamily: fonts.bold,
},

wordGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
},

wordCell: {
    width: '31.5%',
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
},

wordNumber: {
    fontSize: 9,
    fontFamily: fonts.semibold,
},

wordText: {
    flex: 1,
    fontSize: 11,
    fontFamily: fonts.bold,
},

inputLabel: {
    fontSize: 11,
    fontFamily: fonts.bold,
    marginBottom: 8,
    marginTop: 5,
},

textInput: {
    minHeight: 92,
    borderWidth: 1,
    borderRadius: 14,
    padding: 13,
    fontSize: 12,
    lineHeight: 19,
    fontFamily: fonts.medium,
    textAlignVertical: 'top',
},

errorText: {
    color: '#D65A5A',
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fonts.semibold,
    marginTop: 9,
},

secondaryAction: {
    alignItems: 'center',
    paddingVertical: 13,
},

secondaryActionText: {
    fontSize: 11,
    fontFamily: fonts.semibold,
},

statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
},

statusIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
},

statusCopy: {
    flex: 1,
    marginLeft: 12,
},

divider: {
    height: 1,
    opacity: 0.35,
    marginVertical: 17,
},

syncHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
},

syncTitle: {
    fontSize: 13,
    fontFamily: fonts.bold,
},

syncDescription: {
    marginBottom: 8,
},

syncSuccess: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fonts.semibold,
    marginTop: 8,
},

restoreForm: {
    marginBottom: 8,
},

restoreFootnote: {
    fontSize: 10.5,
    lineHeight: 16,
    fontFamily: fonts.medium,
    marginTop: 12,
},

privacyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 18,
},

privacyCopy: {
    flex: 1,
},

privacyTitle: {
    fontSize: 12,
    fontFamily: fonts.bold,
},

privacyDescription: {
    fontSize: 10.5,
    lineHeight: 16,
    fontFamily: fonts.medium,
    marginTop: 4,
},

loadingContainer: {
    paddingVertical: 35,
    alignItems: 'center',
    gap: 12,
},

mutedText: {
    fontSize: 11,
    fontFamily: fonts.medium,
},
});

function createStyles(tokens: ThemeTokens) {
return StyleSheet.create({
    safeArea: {
    flex: 1,
    backgroundColor: tokens.bg,
    },

    content: {
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 70,
    },
});
}

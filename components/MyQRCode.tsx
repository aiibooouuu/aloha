/**
 * Aloha My QR Code
 *
 * Reusable presentation component for the user's public
 * friend invite QR code.
 *
 * The component only renders the encoded invite string.
 * Identity creation and invite construction remain outside
 * the presentation layer.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';

type MyQRCodeProps = {
value: string;
size?: number;
showLabel?: boolean;
};

export default function MyQRCode({
value,
size = 220,
showLabel = true,
}: MyQRCodeProps) {
const { tokens } = useTheme();
const styles = React.useMemo(
    () => createStyles(tokens),
    [tokens],
);

return (
    <View style={styles.container}>
    <View style={styles.qrFrame}>
        <QRCode
        value={value}
        size={size}
        backgroundColor={tokens.textPrimary}
        color={tokens.bg}
        />
    </View>

    {showLabel && (
        <View style={styles.copy}>
        <Text style={styles.title}>My Aloha QR</Text>
        <Text style={styles.body}>
            Scan this code to connect with me.
        </Text>
        </View>
    )}
    </View>
);
}

function createStyles(t: ThemeTokens) {
return StyleSheet.create({
    container: {
    alignItems: 'center',
    },

    qrFrame: {
    padding: 14,
    borderRadius: 22,
    backgroundColor: t.textPrimary,
    borderWidth: 1,
    borderColor: t.borderMuted,
    },

    copy: {
    alignItems: 'center',
    marginTop: 14,
    },

    title: {
    color: t.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    },

    body: {
    color: t.highlight,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
    textAlign: 'center',
    },
});
}

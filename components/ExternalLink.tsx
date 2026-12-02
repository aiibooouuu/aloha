import React from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';

import { theme } from '@/constants/theme';

type ExternalLinkProps = {
  href: string;
  children: React.ReactNode;
};

export default function ExternalLink({
  href,
  children,
}: ExternalLinkProps) {
  const handlePress = async () => {
    const supported = await Linking.canOpenURL(href);

    if (supported) {
      await Linking.openURL(href);
    }
  };

  return (
    <Pressable
      accessibilityRole="link"
      onPress={handlePress}
      style={({ pressed }) => [
        styles.link,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.text}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: 44,
    justifyContent: 'center',
  },
  text: {
    color: theme.dark.action,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
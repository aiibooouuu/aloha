import React from 'react';
import {
  StyleSheet,
  Text,
  type TextProps as RNTextProps,
} from 'react-native';

import { theme } from '@/constants/theme';

type StyledTextProps = RNTextProps & {
  type?: 'body' | 'heading' | 'subheading' | 'caption' | 'link';
};

export default function StyledText({
  style,
  type = 'body',
  ...props
}: StyledTextProps) {
  return (
    <Text
      {...props}
      style={[
        styles.base,
        styles[type],
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    color: theme.dark.textPrimary,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
  },
  heading: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
  },
  subheading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
  },
  caption: {
    color: theme.dark.highlight,
    fontSize: 12,
    lineHeight: 18,
  },
  link: {
    color: theme.dark.action,
    fontSize: 15,
    fontWeight: '600',
  },
});
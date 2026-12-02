import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Colors from '@/constants/Colors';

type EditScreenInfoProps = {
  path: string;
};

export default function EditScreenInfo({
  path,
}: EditScreenInfoProps) {
  return (
    <View>
      <View style={styles.getStartedContainer}>
        <Text style={styles.getStartedText}>
          Open up
          <Text style={styles.codeHighlight}>
            {path}
          </Text>
          to start working on your app!
        </Text>
      </View>

      <View style={styles.helpContainer}>
        <Text style={styles.helpText}>
          Changes you make will automatically appear
          on your device.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  getStartedContainer: {
    marginHorizontal: 50,
    alignItems: 'center',
  },

  getStartedText: {
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',

    color: Colors.dark.text,
  },

  codeHighlight: {
    fontFamily: 'space-mono',

    color: Colors.dark.tint,
  },

  helpContainer: {
    marginTop: 15,
    alignItems: 'center',
  },

  helpText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',

    color: Colors.dark.text,
  },
});
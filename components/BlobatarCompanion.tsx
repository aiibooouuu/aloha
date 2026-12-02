import React from 'react';
import {
Pressable,
StyleSheet,
type GestureResponderEvent,
} from 'react-native';
import { AnimatedBlobatar } from '@blobatar/react-native/animated';
import {
happy,
mad,
sad,
thinking,
surprised,
} from 'blobatar/expression';

type BlobatarCompanionProps = {
name: string;
score: number;
size?: number;
onLookAt?: (x: number, y: number) => void;
};

function getExpression(score: number) {
const safeScore = Math.max(0, Math.min(100, score));

if (safeScore < 25) return mad;
if (safeScore < 45) return sad;
if (safeScore < 65) return thinking;
if (safeScore < 85) return happy;

return surprised;
}

export default function BlobatarCompanion({
name,
score,
size = 140,
onLookAt,
}: BlobatarCompanionProps) {
const expression = getExpression(score);

const handlePress = (event: GestureResponderEvent) => {
    onLookAt?.(
    event.nativeEvent.locationX / size,
    event.nativeEvent.locationY / size,
    );
};

return (
    <Pressable
    accessibilityRole="image"
    accessibilityLabel={`${name}'s animated avatar`}
    onPress={handlePress}
    style={[styles.container, { width: size, height: size }]}
    >
    <AnimatedBlobatar
        name={name}
        size={size}
        expression={expression}
        animate
        background={false}
    />
    </Pressable>
);
}

const styles = StyleSheet.create({
container: {
    alignItems: 'center',
    justifyContent: 'center',
},
});
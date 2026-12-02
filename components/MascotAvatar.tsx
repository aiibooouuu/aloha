import React, {
useEffect,
useMemo,
useRef,
useState,
} from 'react';
import {
StyleSheet,
View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
advanceAvatarPlayback,
createAvatarPlaybackState,
playAvatarAnimation,
renderAvatarDefinition,
renderAvatarFrame,
type AnimationKey,
type AvatarDefinition,
type AvatarPlaybackState,
type ExpressionKey,
type AvatarScene,
} from '@bible-strong/avatar-core';

import avatarDefinition from '@/assets/avatar/aloha.avatar.json';

export type MascotMode = 'home' | 'work';

export type MascotInteraction =
| 'tap'
| 'task-completed'
| 'task-uncompleted'
| 'score-increased'
| 'score-decreased'
| 'milestone'
| 'streak';

type MascotAvatarProps = {
size?: number;

/**
 * Composite score from 0–100.
 *
 * The score controls the mascot's normal/ambient mood.
 * Interactions temporarily override this mood.
 */
score?: number;

/**
 * Home/Work context can slightly change the ambient animation.
 */
mode?: MascotMode;

/**
 * Optional explicit expression override.
 *
 * This is useful for small one-off visual states, but the
 * animation system is the primary behavior source.
 */
expression?: ExpressionKey;

/**
 * A transient interaction takes priority over score mood.
 */
interaction?: MascotInteraction | null;

/**
 * Increment this value whenever the same interaction happens again.
 *
 * Example:
 * interaction="task-completed"
 * interactionId={completedEvents}
 */
interactionId?: number;

/**
 * Disable the automatic animation system if a screen needs
 * direct expression control.
 */
animated?: boolean;
};

const definition =
avatarDefinition as unknown as AvatarDefinition;

const initialScene: AvatarScene =
renderAvatarDefinition(
    definition,
    'neutral',
);

/**
 * The avatar definition is the source of truth for behavior.
 *
 * Animation keys are checked at runtime instead of assuming that
 * every exported avatar contains every behavior.
 *
 * This lets the app use the richer Avatar Lab behavior library
 * when it exists, while safely falling back to idle/neutral for
 * smaller avatar definitions.
 */
const hasAnimation = (
animation: string,
): animation is AnimationKey =>
Boolean(definition.animations[animation]);

const hasExpression = (
expression: string,
): expression is ExpressionKey =>
Boolean(definition.expressions[expression]);

const firstAvailableAnimation = (
preferred: string[],
): AnimationKey => {
for (const key of preferred) {
    if (hasAnimation(key)) {
    return key;
    }
}

const first =
    definition.animationOrder.find((key) =>
    hasAnimation(key),
    );

return first ?? 'idle';
};

const getScoreAnimation = (
score: number,
mode: MascotMode,
): AnimationKey => {
const safeScore = Math.max(
    0,
    Math.min(100, score),
);

if (mode === 'work') {
    if (safeScore >= 90) {
    return firstAvailableAnimation([
        'proud',
        'excited',
        'working',
        'happy',
    ]);
    }

    if (safeScore >= 65) {
    return firstAvailableAnimation([
        'working',
        'happy',
        'idle',
    ]);
    }

    if (safeScore >= 45) {
    return firstAvailableAnimation([
        'thinking',
        'curious',
        'idle',
    ]);
    }

    return firstAvailableAnimation([
    'drowsy',
    'sad',
    'idle',
    ]);
}

if (safeScore >= 90) {
    return firstAvailableAnimation([
    'excited',
    'proud',
    'happy',
    'idle',
    ]);
}

if (safeScore >= 75) {
    return firstAvailableAnimation([
    'happy',
    'playful',
    'idle',
    ]);
}

if (safeScore >= 60) {
    return firstAvailableAnimation([
    'idle',
    'curious',
    'happy',
    ]);
}

if (safeScore >= 40) {
    return firstAvailableAnimation([
    'thinking',
    'curious',
    'drowsy',
    'idle',
    ]);
}

return firstAvailableAnimation([
    'sad',
    'drowsy',
    'idle',
]);
};

/**
 * Interaction animations are deliberately short-lived.
 *
 * They should feel like reactions, not permanent moods.
 */
const getInteractionAnimation = (
interaction: MascotInteraction,
): AnimationKey => {
switch (interaction) {
    case 'task-completed':
    return firstAvailableAnimation([
        'celebrate',
        'happy',
        'proud',
        'idle',
    ]);

    case 'milestone':
    case 'streak':
    return firstAvailableAnimation([
        'celebrate',
        'proud',
        'excited',
        'happy',
    ]);

    case 'score-increased':
    return firstAvailableAnimation([
        'proud',
        'happy',
        'excited',
        'idle',
    ]);

    case 'score-decreased':
    return firstAvailableAnimation([
        'sad',
        'thinking',
        'drowsy',
        'idle',
    ]);

    case 'task-uncompleted':
    return firstAvailableAnimation([
        'thinking',
        'curious',
        'idle',
    ]);

    case 'tap':
    return firstAvailableAnimation([
        'playful',
        'curious',
        'happy',
        'idle',
    ]);

    default:
    return firstAvailableAnimation([
        'idle',
    ]);
}
};

const getAnimationForExpressionFallback = (
expression: ExpressionKey | undefined,
): AnimationKey => {
if (expression && hasExpression(expression)) {
    return firstAvailableAnimation([
    expression,
    'idle',
    ]);
}

return firstAvailableAnimation([
    'idle',
]);
};

const getExpressionKey = (
expression: ExpressionKey | undefined,
): ExpressionKey => {
if (expression && hasExpression(expression)) {
    return expression;
}

return 'neutral';
};

/**
 * Mood colors make the mascot's emotional state readable even when
 * two animations have subtle facial/body movement differences.
 *
 * These stay inside the Aloha pink/mauve family, while the higher
 * energy states become progressively warmer and brighter.
 */
const getMoodColor = (animation: AnimationKey): string => {
switch (animation) {
    case 'sad':
    case 'drowsy':
    return '#8F6A8C';

    case 'thinking':
    case 'confused':
    case 'curious':
    return '#A77BB2';

    case 'idle':
    case 'listening':
    case 'working':
    return '#C58BAA';

    case 'happy':
    case 'playful':
    return '#E06F98';

    case 'proud':
    case 'excited':
    case 'celebrate':
    return '#E9A05B';

    case 'angry':
    return '#C95873';

    case 'scared':
    case 'surprised':
    return '#B783C2';

    case 'shy':
    return '#D58AAE';

    default:
    return '#C58BAA';
}
};

export default function MascotAvatar({
size = 180,
score = 78,
mode = 'home',
expression,
interaction = null,
interactionId = 0,
animated = true,
}: MascotAvatarProps) {
const [scene, setScene] =
    useState<AvatarScene>(initialScene);

const [activeInteraction, setActiveInteraction] =
    useState<MascotInteraction | null>(null);

const playbackRef =
    useRef<AvatarPlaybackState>(
    createAvatarPlaybackState(),
    );

const frameRef =
    useRef<number | null>(null);

const mountedRef =
    useRef(true);


const activeExpression =
    useMemo(
    () => getExpressionKey(expression),
    [expression],
    );

const ambientAnimation =
    useMemo(
    () =>
        expression
        ? getAnimationForExpressionFallback(
            expression,
            )
        : getScoreAnimation(
            score,
            mode,
            ),
    [expression, mode, score],
    );

const requestedAnimation =
    activeInteraction
    ? getInteractionAnimation(activeInteraction)
    : ambientAnimation;

/**
 * Start/restart the selected animation whenever the score,
 * mode, expression, or interaction changes.
 */
useEffect(() => {
    if (!animated) {
    const now = performance.now();
    const fallback =
        createAvatarPlaybackState();

    const next = {
        ...fallback,
        activeExpression,
    };

    playbackRef.current = next;

    setScene(
        renderAvatarFrame(
        definition,
        next,
        now,
        {
            random: Math.random,
            reduceMotion: false,
        },
        ),
    );

    return;
    }

    const now = performance.now();

    const playbackResult =
    playAvatarAnimation(
        definition,
        requestedAnimation,
        now,
    );

    if (!playbackResult.ok) {
    const fallback =
        createAvatarPlaybackState();

    const next = {
        ...fallback,
        activeExpression,
    };

    playbackRef.current = next;

    setScene(
        renderAvatarFrame(
        definition,
        next,
        now,
        {
            random: Math.random,
            reduceMotion: false,
        },
        ),
    );

    return;
    }

    const next = {
    ...playbackResult.value,
    activeExpression,
    };

    playbackRef.current = next;

    setScene(
    renderAvatarFrame(
        definition,
        next,
        now,
        {
        random: Math.random,
        reduceMotion: false,
        },
    ),
    );
}, [
    activeExpression,
    animated,
    interactionId,
    requestedAnimation,
]);

/**
 * Interactions are intentionally temporary.
 *
 * The exported Avatar Lab animations can be loops (including
 * celebrate), so the Home screen should not leave the mascot
 * permanently stuck in a reaction.
 */
useEffect(() => {
    if (!interaction) {
    setActiveInteraction(null);
    return;
    }

    setActiveInteraction(interaction);

    const timeout = setTimeout(() => {
    setActiveInteraction(null);
    }, 1800);

    return () => clearTimeout(timeout);
}, [interaction, interactionId]);

useEffect(() => {
    mountedRef.current = true;

    const animate = (now: number) => {
    if (!mountedRef.current) {
        return;
    }

    /**
     * Transient interactions should not permanently trap the
     * mascot in celebration/sadness/etc.
     *
     * The playback itself remains responsible for its animation
     * loop. This timestamp is intentionally conservative so a
     * future caller can change the interaction without waiting
     * for a fixed timeout.
     */
    const current =
        playbackRef.current;

    const next =
        advanceAvatarPlayback(
        definition,
        current,
        now,
        {
            random: Math.random,
            reduceMotion: false,
        },
        );

    playbackRef.current = next;

    setScene(
        renderAvatarFrame(
        definition,
        next,
        now,
        {
            random: Math.random,
            reduceMotion: false,
        },
        ),
    );

    frameRef.current =
        requestAnimationFrame(animate);
    };

    frameRef.current =
    requestAnimationFrame(animate);

    return () => {
    mountedRef.current = false;

    if (frameRef.current !== null) {
        cancelAnimationFrame(
        frameRef.current,
        );
    }

    frameRef.current = null;
    };
}, []);

return (
    <View
    accessible
    accessibilityRole="image"
    accessibilityLabel="Aloha avatar"
    style={[
        styles.container,
        {
        width: size,
        height: size,
        },
    ]}
    >
    <Svg
        width={size}
        height={size}
        viewBox="-150 -150 300 300"
    >
        {scene.geometry.backPaths.map(
        (path, index) => (
            <Path
            key={`back-${index}`}
            d={path}
            fill={getMoodColor(requestedAnimation)}
            />
        ),
        )}

        <Path
        d={scene.geometry.headPath}
        fill={getMoodColor(requestedAnimation)}
        />

        <Path
        d={scene.geometry.leftPath}
        fill={scene.colors.eyes}
        opacity={
            scene.geometry.leftVisible
            ? 1
            : 0
        }
        />

        <Path
        d={scene.geometry.rightPath}
        fill={scene.colors.eyes}
        opacity={
            scene.geometry.rightVisible
            ? 1
            : 0
        }
        />

        {scene.geometry.frontPaths.map(
        (path, index) => (
            <Path
            key={`front-${index}`}
            d={path}
            fill={getMoodColor(requestedAnimation)}
            />
        ),
        )}
    </Svg>
    </View>
);
}

const styles = StyleSheet.create({
container: {
    alignItems: 'center',
    justifyContent: 'center',
},
});
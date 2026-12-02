import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { ClaySurface } from '@/components/ClaySurface';
import { useTheme } from '@/contexts/theme-context';
import { createStyles } from './HomeStyles';
import { WEIGHT_OPTIONS, type ActivityWeight, type HomeMode, type ChecklistItem } from './homeModel';

type AddTaskModalProps = {
  visible: boolean;
  mode: HomeMode;
  onClose: () => void;
  onAdd: (item: ChecklistItem) => void;
};

export default function AddTaskModal({ visible, mode, onClose, onAdd }: AddTaskModalProps) {
  const { tokens } = useTheme();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemWeight, setNewItemWeight] = useState<ActivityWeight>('standard');
  const modalBackdropOpacity = useSharedValue(0);
  const modalCardProgress = useSharedValue(0);

  const modalCardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: modalCardProgress.value,
    transform: [
      { translateY: (1 - modalCardProgress.value) * 26 },
      { scale: 0.94 + modalCardProgress.value * 0.06 },
    ],
  }));

  const resetAndOpen = useCallback(() => {
    setNewItemTitle('');
    setNewItemWeight('standard');
    modalCardProgress.value = 0;
    modalBackdropOpacity.value = 0;
  }, []);

  useEffect(() => {
    if (visible) {
      resetAndOpen();
      modalBackdropOpacity.value = withTiming(1, { duration: 220 });
      modalCardProgress.value = withSpring(1, { damping: 16, stiffness: 190, mass: 0.7 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = useCallback(() => {
    modalBackdropOpacity.value = withTiming(0, { duration: 150 });
    modalCardProgress.value = withTiming(0, { duration: 150 }, (finished) => {
      if (finished) runOnJS(onClose)();
    });
  }, [onClose]);

  const handleAdd = () => {
    const title = newItemTitle.trim();
    if (!title) return;
    onAdd({ id: `${mode}-${Date.now()}`, title, completed: false, weight: newItemWeight });
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.modalBackdrop} onPress={close}>
        <Animated.View style={modalCardAnimatedStyle}>
          <Pressable onPress={(event) => event.stopPropagation()}>
            <ClaySurface flat radius={28} style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add to {mode === 'home' ? 'today' : "today's work"}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={({ pressed }) => [pressed && styles.pressed]}>
                  <ClaySurface flat radius={16} outerStyle={styles.modalCloseOuter} style={styles.modalCloseButton}>
                    <X size={18} strokeWidth={2.2} color={tokens.highlight} />
                  </ClaySurface>
                </Pressable>
              </View>

              <ClaySurface flat pressed radius={16} style={styles.modalInputSurface}>
                <TextInput
                  value={newItemTitle}
                  onChangeText={setNewItemTitle}
                  placeholder="What do you need to do?"
                  placeholderTextColor={tokens.borderMuted}
                  style={styles.modalInput}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={handleAdd}
                />
              </ClaySurface>

              <Text style={styles.modalSectionLabel}>HOW MUCH SHOULD THIS COUNT?</Text>
              <View style={styles.weightPickerRow}>
                {WEIGHT_OPTIONS.map((option) => {
                  const active = newItemWeight === option.value;
                  return (
                    <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ selected: active }} onPress={() => setNewItemWeight(option.value)} style={styles.weightOptionHit}>
                      {active ? (
                        <ClaySurface flat tint={tokens.action} radius={16} style={styles.weightOptionCard}>
                          <Text style={styles.weightOptionLabelActive}>{option.label}</Text>
                          <Text style={styles.weightOptionPointsActive}>{option.points} pt{option.points > 1 ? 's' : ''}</Text>
                        </ClaySurface>
                      ) : (
                        <ClaySurface flat pressed radius={16} style={styles.weightOptionCardInactive}>
                          <Text style={styles.weightOptionLabel}>{option.label}</Text>
                          <Text style={styles.weightOptionPoints}>{option.points} pt{option.points > 1 ? 's' : ''}</Text>
                        </ClaySurface>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.modalActions}>
                <Pressable onPress={close} style={styles.modalCancelHit}>
                  <ClaySurface flat pressed radius={16} style={styles.modalCancel}>
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </ClaySurface>
                </Pressable>
                <Pressable onPress={handleAdd} disabled={!newItemTitle.trim()} style={styles.modalSubmitHit}>
                  <ClaySurface flat tint={tokens.action} radius={16} style={[styles.modalSubmit, !newItemTitle.trim() && styles.modalSubmitDisabled]}>
                    <Text style={styles.modalSubmitText}>Add task</Text>
                  </ClaySurface>
                </Pressable>
              </View>
            </ClaySurface>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

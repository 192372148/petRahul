import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';

const STEPS = [
  'Ensure your own safety first (check traffic / hazards).',
  'Approach slowly and calmly; avoid sudden movements or loud voices.',
  'Use thick gloves or a towel before handling a frightened or injured animal.',
  'Take clear photos from a safe distance so rescuers can assess injuries.',
  'Pin the exact GPS location and nearby landmark in the report.',
  'Offer clean water only if the animal is alert — never force-feed.',
  'Move the animal out of immediate traffic ONLY if safe to do so.',
  'Keep onlookers and other pets away to lower stress.',
];

export const EmergencyChecklistScreen: React.FC = () => {
  const [checked, setChecked] = useState<boolean[]>(STEPS.map(() => false));
  const doneCount = checked.filter(Boolean).length;

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.banner}>
        <Ionicons name="shield-checkmark" size={28} color={AppColors.error} />
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>Before Rescuers Arrive</Text>
          <Text style={styles.bannerSub}>
            {doneCount} of {STEPS.length} safety steps completed
          </Text>
        </View>
      </View>

      {STEPS.map((text, idx) => {
        const isDone = checked[idx];
        return (
          <TouchableOpacity
            key={text}
            style={styles.row}
            onPress={() =>
              setChecked((prev) => prev.map((v, i) => (i === idx ? !v : v)))
            }
          >
            <Ionicons
              name={isDone ? 'checkbox' : 'square-outline'}
              size={22}
              color={isDone ? AppColors.primary : AppColors.outline}
            />
            <Text style={[styles.rowText, isDone && styles.doneText]}>{text}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppColors.errorContainer,
    borderRadius: Radius.lg,
    padding: 16,
    marginBottom: 16,
  },
  bannerTitle: { fontSize: 16, fontWeight: '700', color: AppColors.onErrorContainer },
  bannerSub: { fontSize: 12.5, color: AppColors.onErrorContainer, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  rowText: { flex: 1, fontSize: 14, color: AppColors.onSurface },
  doneText: { textDecorationLine: 'line-through', color: AppColors.outline },
});

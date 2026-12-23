import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';
import { RescueCaseModel } from '../models/types';
import { EmergencyBadge, RescueStatusBadge } from './Badges';

function isVideo(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.endsWith('.mp4') || lower.endsWith('.mov');
}

export const RescueCaseCard: React.FC<{
  rescueCase: RescueCaseModel;
  distanceText?: string | null;
  onPress?: () => void;
  footer?: React.ReactNode;
}> = ({ rescueCase, distanceText, onPress, footer }) => {
  const thumb = rescueCase.mediaUrls.find((u) => !isVideo(u));
  const accent =
    rescueCase.emergencyLevel === 'critical'
      ? AppColors.error
      : rescueCase.emergencyLevel === 'high'
        ? AppColors.secondaryContainer
        : AppColors.primary;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.card}
    >
      <View style={[styles.accentBar, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <View style={styles.badgeRow}>
          <View style={styles.codePill}>
            <Text style={styles.codeText}>{rescueCase.displayCode}</Text>
          </View>
          <EmergencyBadge level={rescueCase.emergencyLevel} />
          <RescueStatusBadge status={rescueCase.status} />
          {distanceText ? (
            <View style={styles.distRow}>
              <Ionicons name="navigate" size={12} color={AppColors.primary} />
              <Text style={styles.distText}>{distanceText}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.mainRow}>
          <View style={styles.thumbBox}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.thumb} />
            ) : (
              <Ionicons name="paw" size={28} color={AppColors.onSurfaceVariant} />
            )}
          </View>
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={1}>
              {rescueCase.animal.condition} {rescueCase.animal.species}
            </Text>
            <View style={styles.locRow}>
              <Ionicons
                name="location-outline"
                size={14}
                color={AppColors.onSurfaceVariant}
              />
              <Text style={styles.address} numberOfLines={1}>
                {rescueCase.locationAddress}
              </Text>
            </View>
            <Text style={styles.date}>
              {new Date(rescueCase.reportedAt).toLocaleString()}
            </Text>
          </View>
        </View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.45)',
    marginBottom: 12,
    overflow: 'hidden',
  },
  accentBar: {
    width: 6,
  },
  body: {
    flex: 1,
    padding: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  codePill: {
    backgroundColor: AppColors.surfaceContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.onSurfaceVariant,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  distText: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.primary,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumbBox: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: AppColors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
    color: AppColors.onSurface,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  address: {
    flex: 1,
    fontSize: 12.5,
    color: AppColors.onSurfaceVariant,
  },
  date: {
    fontSize: 11,
    color: AppColors.outline,
    marginTop: 3,
  },
  footer: {
    marginTop: 12,
  },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';
import {
  EmergencyLevel,
  RESCUE_STATUS_LABELS,
  RescueStatus,
} from '../models/types';

export const EmergencyBadge: React.FC<{ level: EmergencyLevel }> = ({ level }) => {
  const bg =
    level === 'critical'
      ? AppColors.error
      : level === 'high'
        ? AppColors.secondaryContainer
        : level === 'medium'
          ? 'rgba(252,130,12,0.18)'
          : 'rgba(76,175,80,0.15)';
  const fg =
    level === 'critical' || level === 'high'
      ? '#FFFFFF'
      : level === 'medium'
        ? '#723600'
        : AppColors.primary;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Ionicons
        name={level === 'critical' ? 'warning' : 'alert-circle-outline'}
        size={12}
        color={fg}
      />
      <Text style={[styles.badgeText, { color: fg }]}>{level.toUpperCase()}</Text>
    </View>
  );
};

export const RescueStatusBadge: React.FC<{ status: RescueStatus }> = ({ status }) => {
  const color =
    status === 'reported'
      ? AppColors.secondary
      : status === 'verified'
        ? AppColors.info
        : status === 'assigned' || status === 'accepted'
          ? '#1565C0'
          : status === 'inProgress'
            ? AppColors.warning
            : status === 'rescued' || status === 'medical'
              ? AppColors.primaryContainer
              : status === 'completed'
                ? AppColors.primary
                : AppColors.outline;

  return (
    <View
      style={[
        styles.statusBadge,
        { backgroundColor: `${color}1A`, borderColor: `${color}55` },
      ]}
    >
      <Text style={[styles.statusText, { color }]}>
        {RESCUE_STATUS_LABELS[status].toUpperCase()}
      </Text>
    </View>
  );
};

export const VerificationBanner: React.FC<{ roleName: string }> = ({ roleName }) => (
  <View style={styles.verifyBanner}>
    <Ionicons name="shield-checkmark-outline" size={20} color={AppColors.secondary} />
    <Text style={styles.verifyText}>
      Your {roleName} account is pending admin verification. Some actions may be restricted until verified.
    </Text>
  </View>
);

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFF3E0',
    borderColor: AppColors.secondaryContainer,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  verifyText: {
    flex: 1,
    fontSize: 12.5,
    color: '#5E2C00',
    fontWeight: '500',
  },
});

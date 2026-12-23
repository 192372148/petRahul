import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';

export const KpiCard: React.FC<{
  title: string;
  value: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}> = ({ title, value, subtitle, icon, color }) => (
  <View style={styles.kpiCard}>
    <View style={[styles.kpiIconBox, { backgroundColor: `${color}1F` }]}>
      <Ionicons name={icon} size={20} color={color} />
    </View>
    <Text style={styles.kpiValue}>{value}</Text>
    <Text style={styles.kpiTitle} numberOfLines={1}>
      {title}
    </Text>
    {subtitle ? (
      <Text style={styles.kpiSubtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    ) : null}
  </View>
);

export const EmptyStateView: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, message, actionLabel, onAction }) => (
  <View style={styles.centerBox}>
    <View style={styles.emptyCircle}>
      <Ionicons name={icon} size={36} color={AppColors.primary} />
    </View>
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyMessage}>{message}</Text>
    {actionLabel && onAction ? (
      <TouchableOpacity style={styles.primaryBtn} onPress={onAction}>
        <Text style={styles.primaryBtnText}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const ErrorStateView: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <View style={styles.centerBox}>
    <Ionicons name="alert-circle-outline" size={40} color={AppColors.error} />
    <Text style={[styles.emptyMessage, { color: AppColors.error, marginTop: 10 }]}>
      {message}
    </Text>
    {onRetry ? (
      <TouchableOpacity style={styles.outlineBtn} onPress={onRetry}>
        <Text style={styles.outlineBtnText}>Retry</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const LoadingView: React.FC<{ message?: string }> = ({ message }) => (
  <View style={styles.centerBox}>
    <ActivityIndicator size="large" color={AppColors.primary} />
    {message ? <Text style={[styles.emptyMessage, { marginTop: 10 }]}>{message}</Text> : null}
  </View>
);

export const SectionHeader: React.FC<{
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, actionLabel, onAction }) => (
  <View style={styles.sectionRow}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel && onAction ? (
      <TouchableOpacity onPress={onAction}>
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  kpiCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '700',
    color: AppColors.onSurface,
  },
  kpiTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: AppColors.onSurfaceVariant,
    marginTop: 2,
  },
  kpiSubtitle: {
    fontSize: 11,
    color: AppColors.outline,
    marginTop: 2,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  emptyCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: AppColors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.onSurface,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 13.5,
    color: AppColors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 6,
  },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: Radius.md,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  outlineBtn: {
    marginTop: 14,
    borderColor: AppColors.primary,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  outlineBtnText: {
    color: AppColors.primary,
    fontWeight: '600',
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: AppColors.onSurface,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.primary,
  },
});

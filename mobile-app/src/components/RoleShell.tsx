import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';

export interface NavTabItem {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  selectedIcon: keyof typeof Ionicons.glyphMap;
}

interface Props {
  roleLabel: string;
  tabs: NavTabItem[];
  selectedIndex: number;
  onSelectTab: (idx: number) => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  fab?: React.ReactNode;
  children: React.ReactNode;
}

export const RoleShell: React.FC<Props> = ({
  roleLabel,
  tabs,
  selectedIndex,
  onSelectTab,
  onOpenNotifications,
  onOpenProfile,
  fab,
  children,
}) => {
  const { unreadNotificationCount } = useAppState();
  const visibleTabs = tabs.slice(0, 5);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Ionicons name="paw" size={24} color={AppColors.primary} />
          <View>
            <Text style={styles.brandTitle}>Save the Paws</Text>
            <Text style={styles.roleSubtitle}>{roleLabel}</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity onPress={onOpenNotifications} style={styles.iconBtn}>
            <Ionicons name="notifications-outline" size={22} color={AppColors.onSurface} />
            {unreadNotificationCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity onPress={onOpenProfile} style={styles.iconBtn}>
            <Ionicons name="person-circle-outline" size={24} color={AppColors.onSurface} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.content}>{children}</View>

      {fab ? <View style={styles.fabWrap}>{fab}</View> : null}

      <View style={styles.bottomNav}>
        {visibleTabs.map((t, idx) => {
          const active = idx === selectedIndex;
          return (
            <TouchableOpacity
              key={t.label}
              style={styles.navItem}
              onPress={() => onSelectTab(idx)}
            >
              <View
                style={[
                  styles.navPill,
                  active && { backgroundColor: 'rgba(252,130,12,0.22)' },
                ]}
              >
                <Ionicons
                  name={active ? t.selectedIcon : t.icon}
                  size={20}
                  color={active ? AppColors.secondary : AppColors.onSurfaceVariant}
                />
              </View>
              <Text
                style={[
                  styles.navLabel,
                  active && { color: AppColors.onSurface, fontWeight: '700' },
                ]}
                numberOfLines={1}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(192,201,187,0.45)',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandTitle: { fontSize: 16, fontWeight: '700', color: AppColors.primary },
  roleSubtitle: { fontSize: 11.5, color: AppColors.onSurfaceVariant },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: { padding: 6, position: 'relative' },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: AppColors.error,
    borderRadius: 10,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '700' },
  content: { flex: 1 },
  fabWrap: { position: 'absolute', right: 18, bottom: 76 },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: AppColors.surfaceContainer,
    borderTopWidth: 1,
    borderTopColor: 'rgba(192,201,187,0.45)',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  navLabel: {
    fontSize: 11,
    color: AppColors.onSurfaceVariant,
    marginTop: 2,
  },
});

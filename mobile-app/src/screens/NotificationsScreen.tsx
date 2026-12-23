import React, { useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyStateView } from '../components/CommonUI';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';

export const NotificationsScreen: React.FC = () => {
  const {
    notifications,
    unreadNotificationCount,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppState();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshNotifications();
    setRefreshing(false);
  };

  const iconForType = (t: string): keyof typeof Ionicons.glyphMap => {
    if (t === 'emergency') return 'warning';
    if (t === 'assignment') return 'person-add-outline';
    if (t === 'status_update') return 'sync-outline';
    if (t === 'adoption') return 'heart-outline';
    if (t === 'medical') return 'medkit-outline';
    if (t === 'verification') return 'shield-checkmark-outline';
    if (t === 'message') return 'chatbubble-outline';
    return 'notifications-outline';
  };

  return (
    <View style={styles.root}>
      {unreadNotificationCount > 0 ? (
        <TouchableOpacity style={styles.markAllBtn} onPress={markAllNotificationsRead}>
          <Text style={styles.markAllText}>Mark all as read ({unreadNotificationCount})</Text>
        </TouchableOpacity>
      ) : null}

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyStateView
            icon="notifications-off-outline"
            title="All caught up"
            message="Rescue assignments, status updates, and adoption alerts appear here."
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.card,
              !item.isRead && {
                backgroundColor: AppColors.surfaceContainerLow,
                borderColor: AppColors.primary,
              },
            ]}
            onPress={() => {
              if (!item.isRead) markNotificationRead(item.id);
            }}
          >
            <View style={styles.iconBox}>
              <Ionicons
                name={iconForType(item.type)}
                size={20}
                color={item.type === 'emergency' ? AppColors.error : AppColors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, !item.isRead && { fontWeight: '700' }]}>
                {item.title}
              </Text>
              <Text style={styles.body}>{item.body}</Text>
              <Text style={styles.time}>{new Date(item.createdAt).toLocaleString()}</Text>
            </View>
            {!item.isRead ? <View style={styles.dot} /> : null}
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AppColors.background },
  markAllBtn: { alignSelf: 'flex-end', paddingHorizontal: 16, paddingTop: 10 },
  markAllText: { color: AppColors.primary, fontWeight: '700', fontSize: 13 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: AppColors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 14.5, fontWeight: '600', color: AppColors.onSurface },
  body: { fontSize: 13, color: AppColors.onSurfaceVariant, marginTop: 3 },
  time: { fontSize: 11, color: AppColors.outline, marginTop: 4 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: AppColors.secondaryContainer,
    marginTop: 4,
  },
});

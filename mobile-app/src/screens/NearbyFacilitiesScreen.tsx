import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyStateView, ErrorStateView, LoadingView } from '../components/CommonUI';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { ShelterModel, UserModel } from '../models/types';
import { DatabaseService } from '../services/databaseService';
import { LocationService } from '../services/locationService';

export const NearbyFacilitiesScreen: React.FC = () => {
  const { currentLocation } = useAppState();
  const [tab, setTab] = useState<'shelters' | 'vets'>('shelters');
  const [shelters, setShelters] = useState<ShelterModel[]>([]);
  const [vets, setVets] = useState<UserModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [sRes, vRes] = await Promise.all([
      DatabaseService.fetchShelters(),
      DatabaseService.fetchUsers('veterinarian'),
    ]);
    setLoading(false);
    if (sRes.isFailure && vRes.isFailure) {
      setError(sRes.error ?? vRes.error ?? 'Failed to load facilities.');
      return;
    }
    setShelters(sRes.data ?? []);
    setVets(vRes.data ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingView message="Loading shelters & vets..." />;
  if (error) return <ErrorStateView message={error} onRetry={load} />;

  return (
    <View style={styles.root}>
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'shelters' && styles.tabActive]}
          onPress={() => setTab('shelters')}
        >
          <Text style={[styles.tabText, tab === 'shelters' && { color: '#FFFFFF' }]}>
            Shelters ({shelters.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'vets' && styles.tabActive]}
          onPress={() => setTab('vets')}
        >
          <Text style={[styles.tabText, tab === 'vets' && { color: '#FFFFFF' }]}>
            Veterinarians ({vets.length})
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'shelters' ? (
        <FlatList
          data={shelters}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="business-outline"
              title="No shelters registered yet"
              message="Partner shelters will appear here once registered."
            />
          }
          renderItem={({ item }) => {
            const dist =
              currentLocation && item.latitude != null && item.longitude != null
                ? LocationService.formatDistance(
                    LocationService.distanceKm(
                      currentLocation.latitude,
                      currentLocation.longitude,
                      item.latitude,
                      item.longitude,
                    ),
                  )
                : null;
            const avail = Math.max(0, item.totalCapacity - item.currentOccupancy);
            return (
              <View style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{item.name}</Text>
                  <Text style={styles.sub}>
                    {item.address}, {item.city}
                  </Text>
                  <Text style={styles.sub}>
                    Capacity: {avail}/{item.totalCapacity} available{dist ? ` • ${dist}` : ''}
                  </Text>
                </View>
                {item.phone ? (
                  <TouchableOpacity
                    style={{ padding: 8 }}
                    onPress={() => LocationService.callPhone(item.phone!)}
                  >
                    <Ionicons name="call" size={20} color={AppColors.primary} />
                  </TouchableOpacity>
                ) : null}
                {item.latitude != null && item.longitude != null ? (
                  <TouchableOpacity
                    style={{ padding: 8 }}
                    onPress={() =>
                      LocationService.openExternalNavigation(
                        item.latitude!,
                        item.longitude!,
                        item.name,
                      )
                    }
                  >
                    <Ionicons name="navigate" size={20} color={AppColors.secondary} />
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={vets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="medkit-outline"
              title="No veterinarians registered yet"
              message="Verified veterinarians will appear here once registered."
            />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Dr. {item.name}</Text>
                <Text style={styles.sub}>
                  {item.specialization ?? 'Veterinary Care'} • {item.city}
                </Text>
              </View>
              {item.phone ? (
                <TouchableOpacity
                  style={{ padding: 8 }}
                  onPress={() => LocationService.callPhone(item.phone)}
                >
                  <Ionicons name="call" size={20} color={AppColors.primary} />
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AppColors.background },
  tabRow: { flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 6 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    alignItems: 'center',
    backgroundColor: AppColors.surfaceContainerLowest,
  },
  tabActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: AppColors.onSurface },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  title: { fontSize: 15, fontWeight: '700', color: AppColors.onSurface },
  sub: { fontSize: 12.5, color: AppColors.onSurfaceVariant, marginTop: 2 },
});

import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { VerificationBanner } from '../components/Badges';
import { RescueCaseCard } from '../components/CaseCard';
import { EmptyStateView, KpiCard, SectionHeader } from '../components/CommonUI';
import { NavTabItem, RoleShell } from '../components/RoleShell';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { isCaseActive, isOpenForRescuer, RescueCaseModel } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { LocationService } from '../services/locationService';

type Props = NativeStackScreenProps<RootStackParamList, 'RescuerDashboard'>;

const TABS: NavTabItem[] = [
  { label: 'Missions', icon: 'alert-circle-outline', selectedIcon: 'alert-circle' },
  { label: 'Assigned', icon: 'checkmark-done-outline', selectedIcon: 'checkmark-done' },
  { label: 'Live Map', icon: 'map-outline', selectedIcon: 'map' },
  { label: 'History', icon: 'time-outline', selectedIcon: 'time' },
];

export const RescuerDashboard: React.FC<Props> = ({ navigation }) => {
  const {
    currentUser,
    allCases,
    activeCases,
    completedCases,
    currentLocation,
    refreshCases,
    refreshDeviceLocation,
    assignRescuer,
    toggleAvailability,
  } = useAppState();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    refreshDeviceLocation();
  }, [refreshDeviceLocation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshCases();
    setRefreshing(false);
  };

  const distanceText = (rc: RescueCaseModel): string | null => {
    if (!currentLocation || (rc.latitude === 0 && rc.longitude === 0)) return null;
    const km = LocationService.distanceKm(
      currentLocation.latitude,
      currentLocation.longitude,
      rc.latitude,
      rc.longitude,
    );
    return LocationService.formatDistance(km);
  };

  const openCases = activeCases.filter(
    (c) => isOpenForRescuer(c.status) && !c.rescuerId,
  );
  const myAssigned = activeCases.filter((c) => c.rescuerId === currentUser?.id);
  const myHistory = allCases.filter(
    (c) => c.rescuerId === currentUser?.id && !isCaseActive(c.status),
  );

  const renderMissions = () => (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {currentUser && !currentUser.isVerified ? (
        <VerificationBanner roleName="Rescuer" />
      ) : null}

      <View style={styles.statusCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>
            Hello, {currentUser?.name.split(' ')[0] ?? 'Rescuer'}
          </Text>
          <Text style={styles.zoneText} numberOfLines={1}>
            {currentLocation?.address ?? 'Tap GPS icon to detect zone'}
          </Text>
        </View>
        <TouchableOpacity
          style={{ padding: 6 }}
          onPress={async () => {
            const res = await refreshDeviceLocation();
            if (res.isFailure) Alert.alert('GPS', res.error ?? 'GPS unavailable.');
          }}
        >
          <Ionicons name="locate" size={22} color={AppColors.primary} />
        </TouchableOpacity>
        <View style={{ alignItems: 'center' }}>
          <Switch
            value={currentUser?.isAvailable ?? false}
            trackColor={{ true: AppColors.primary }}
            onValueChange={async () => {
              const res = await toggleAvailability();
              if (res.isFailure) Alert.alert('Error', res.error ?? 'Failed.');
            }}
          />
          <Text style={styles.availLabel}>
            {currentUser?.isAvailable ? 'ONLINE' : 'OFFLINE'}
          </Text>
        </View>
      </View>

      <View style={styles.kpiRow}>
        <KpiCard title="Open Alerts" value={`${openCases.length}`} icon="warning-outline" color={AppColors.error} />
        <KpiCard title="My Active" value={`${myAssigned.length}`} icon="walk-outline" color={AppColors.secondary} />
        <KpiCard
          title="Completed"
          value={`${completedCases.filter((c) => c.rescuerId === currentUser?.id).length}`}
          icon="checkmark-circle-outline"
          color={AppColors.primary}
        />
      </View>

      <SectionHeader title={`Nearby Rescue Requests (${openCases.length})`} />
      {openCases.length === 0 ? (
        <EmptyStateView
          icon="checkmark-circle-outline"
          title="No open requests"
          message="New emergency rescue reports will appear here in real time."
        />
      ) : (
        openCases.map((rc) => (
          <RescueCaseCard
            key={rc.id}
            rescueCase={rc}
            distanceText={distanceText(rc)}
            onPress={() => navigation.navigate('CaseDetails', { rescueCase: rc })}
            footer={
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={async () => {
                    if (!currentUser) return;
                    const res = await assignRescuer({
                      caseId: rc.id,
                      rescuerId: currentUser.id,
                      autoAccept: true,
                      reporterId: rc.reporterId,
                    });
                    if (res.isFailure) {
                      Alert.alert('Error', res.error ?? 'Failed to accept.');
                    } else {
                      Alert.alert('Accepted', 'Mission accepted!');
                      setSelectedIndex(1);
                    }
                  }}
                >
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  <Text style={styles.acceptText}>Accept Mission</Text>
                </TouchableOpacity>
                {rc.latitude !== 0 || rc.longitude !== 0 ? (
                  <TouchableOpacity
                    style={styles.navIconBtn}
                    onPress={() =>
                      LocationService.openExternalNavigation(rc.latitude, rc.longitude, rc.displayCode)
                    }
                  >
                    <Ionicons name="navigate-outline" size={18} color={AppColors.primary} />
                  </TouchableOpacity>
                ) : null}
              </View>
            }
          />
        ))
      )}
    </ScrollView>
  );

  const renderAssigned = () => (
    <FlatList
      data={myAssigned}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      ListEmptyComponent={
        <EmptyStateView
          icon="clipboard-outline"
          title="No assigned cases"
          message="Accept an open mission from the Missions tab to get started."
        />
      }
      renderItem={({ item }) => (
        <RescueCaseCard
          rescueCase={item}
          distanceText={distanceText(item)}
          onPress={() => navigation.navigate('CaseDetails', { rescueCase: item })}
          footer={
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => navigation.navigate('CaseDetails', { rescueCase: item })}
              >
                <Text style={styles.outlineBtnText}>Update Status / Proof</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navIconBtn}
                onPress={() => navigation.navigate('RescueChat', { rescueCase: item })}
              >
                <Ionicons name="chatbubble-outline" size={18} color={AppColors.primary} />
              </TouchableOpacity>
            </View>
          }
        />
      )}
    />
  );

  const renderMap = () => {
    const withCoords = activeCases.filter((c) => c.latitude !== 0 || c.longitude !== 0);
    const center = currentLocation
      ? { latitude: currentLocation.latitude, longitude: currentLocation.longitude }
      : withCoords[0]
        ? { latitude: withCoords[0].latitude, longitude: withCoords[0].longitude }
        : { latitude: 20.5937, longitude: 78.9629 };

    return (
      <MapView
        style={{ flex: 1 }}
        initialRegion={{
          ...center,
          latitudeDelta: withCoords.length > 0 ? 0.15 : 12,
          longitudeDelta: withCoords.length > 0 ? 0.15 : 12,
        }}
        showsUserLocation
      >
        {withCoords.map((rc) => (
          <Marker
            key={rc.id}
            coordinate={{ latitude: rc.latitude, longitude: rc.longitude }}
            title={`${rc.displayCode} • ${rc.animal.species}`}
            description={rc.locationAddress}
            pinColor={rc.emergencyLevel === 'critical' ? AppColors.error : AppColors.primary}
            onCalloutPress={() => navigation.navigate('CaseDetails', { rescueCase: rc })}
          />
        ))}
      </MapView>
    );
  };

  return (
    <RoleShell
      roleLabel="Rescuer Console"
      tabs={TABS}
      selectedIndex={selectedIndex}
      onSelectTab={setSelectedIndex}
      onOpenNotifications={() => navigation.navigate('Notifications')}
      onOpenProfile={() => navigation.navigate('Profile')}
    >
      {selectedIndex === 0 ? (
        renderMissions()
      ) : selectedIndex === 1 ? (
        renderAssigned()
      ) : selectedIndex === 2 ? (
        renderMap()
      ) : (
        <FlatList
          data={myHistory}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="time-outline"
              title="No rescue history yet"
              message="Completed rescues you handled will appear here."
            />
          }
          renderItem={({ item }) => (
            <RescueCaseCard
              rescueCase={item}
              onPress={() => navigation.navigate('CaseDetails', { rescueCase: item })}
            />
          )}
        />
      )}
    </RoleShell>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 16,
    marginBottom: 14,
  },
  greeting: { fontSize: 18, fontWeight: '700', color: AppColors.onSurface },
  zoneText: { fontSize: 12, color: AppColors.onSurfaceVariant, marginTop: 2 },
  availLabel: { fontSize: 10, fontWeight: '700', color: AppColors.primary },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  actionRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  outlineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  outlineBtnText: { color: AppColors.primary, fontWeight: '700', fontSize: 13 },
  navIconBtn: {
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    padding: 10,
  },
});

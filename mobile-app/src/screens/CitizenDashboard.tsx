import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RescueCaseCard } from '../components/CaseCard';
import { EmptyStateView, SectionHeader } from '../components/CommonUI';
import { NavTabItem, RoleShell } from '../components/RoleShell';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { isCaseActive } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { AdoptPetsContent } from './AdoptPetsScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'CitizenDashboard'>;

const TABS: NavTabItem[] = [
  { label: 'Home', icon: 'home-outline', selectedIcon: 'home' },
  { label: 'My Cases', icon: 'document-text-outline', selectedIcon: 'document-text' },
  { label: 'History', icon: 'time-outline', selectedIcon: 'time' },
  { label: 'Adopt', icon: 'heart-outline', selectedIcon: 'heart' },
];

export const CitizenDashboard: React.FC<Props> = ({ navigation }) => {
  const {
    currentUser,
    allCases,
    currentLocation,
    refreshCases,
    refreshDeviceLocation,
  } = useAppState();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!currentLocation) {
      refreshDeviceLocation();
    }
  }, [currentLocation, refreshDeviceLocation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshCases();
    setRefreshing(false);
  };

  const myCases = allCases.filter((c) => c.reporterId === currentUser?.id);
  const myActive = myCases.filter((c) => isCaseActive(c.status));
  const myHistory = myCases.filter((c) => !isCaseActive(c.status));

  const firstName = currentUser?.name.split(' ')[0] ?? 'Friend';
  const locText =
    currentLocation?.address ??
    (currentUser?.city ? currentUser.city : 'Tap to detect GPS location');

  const quickActions: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    color: string;
    onPress: () => void;
  }[] = [
    { icon: 'document-text-outline', label: 'My Reports', color: AppColors.primary, onPress: () => setSelectedIndex(1) },
    { icon: 'heart-outline', label: 'Adopt Pet', color: AppColors.secondary, onPress: () => setSelectedIndex(3) },
    { icon: 'medkit-outline', label: 'Vets & Shelters', color: AppColors.info, onPress: () => navigation.navigate('NearbyFacilities') },
    { icon: 'checkbox-outline', label: 'Checklist', color: AppColors.tertiary, onPress: () => navigation.navigate('EmergencyChecklist') },
    { icon: 'gift-outline', label: 'Donate', color: AppColors.primaryContainer, onPress: () => navigation.navigate('Donate') },
    { icon: 'help-circle-outline', label: 'Help & Volunteer', color: AppColors.onSurfaceVariant, onPress: () => navigation.navigate('HelpSupport') },
  ];

  const renderHome = () => (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.greeting}>Hello, {firstName}</Text>
      <TouchableOpacity
        style={styles.locRow}
        onPress={async () => {
          const res = await refreshDeviceLocation();
          if (res.isFailure) Alert.alert('GPS', res.error ?? 'GPS unavailable.');
        }}
      >
        <Ionicons name="location" size={16} color={AppColors.primary} />
        <Text style={styles.locText} numberOfLines={1}>
          {locText}
        </Text>
        <Ionicons name="refresh" size={14} color={AppColors.primary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.reportCta}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('ReportWizard')}
      >
        <Ionicons name="megaphone" size={40} color="#FFFFFF" />
        <Text style={styles.reportCtaTitle}>REPORT AN ANIMAL</Text>
        <Text style={styles.reportCtaSub}>
          Injured, abandoned, or emergency? Send GPS & photos now.
        </Text>
      </TouchableOpacity>

      <SectionHeader title="Quick Actions" />
      <View style={styles.quickGrid}>
        {quickActions.map((qa) => (
          <TouchableOpacity key={qa.label} style={styles.quickCard} onPress={qa.onPress}>
            <View style={[styles.quickIcon, { backgroundColor: `${qa.color}1F` }]}>
              <Ionicons name={qa.icon} size={20} color={qa.color} />
            </View>
            <Text style={styles.quickLabel} numberOfLines={1}>
              {qa.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <SectionHeader
        title={`Active Rescues (${myActive.length})`}
        actionLabel={myActive.length > 0 ? 'View All' : undefined}
        onAction={() => setSelectedIndex(1)}
      />
      {myActive.length === 0 ? (
        <EmptyStateView
          icon="paw-outline"
          title="No active reports"
          message="Reports you submit will show live status tracking right here."
          actionLabel="Report Animal"
          onAction={() => navigation.navigate('ReportWizard')}
        />
      ) : (
        myActive.slice(0, 3).map((c) => (
          <RescueCaseCard
            key={c.id}
            rescueCase={c}
            onPress={() => navigation.navigate('CaseDetails', { rescueCase: c })}
          />
        ))
      )}
    </ScrollView>
  );

  const renderCaseList = (
    data: typeof myCases,
    emptyTitle: string,
    emptyMessage: string,
  ) => (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ padding: 16, flexGrow: 1 }}
      ListEmptyComponent={
        <EmptyStateView icon="folder-open-outline" title={emptyTitle} message={emptyMessage} />
      }
      renderItem={({ item }) => (
        <RescueCaseCard
          rescueCase={item}
          onPress={() => navigation.navigate('CaseDetails', { rescueCase: item })}
        />
      )}
    />
  );

  return (
    <RoleShell
      roleLabel="Citizen Portal"
      tabs={TABS}
      selectedIndex={selectedIndex}
      onSelectTab={setSelectedIndex}
      onOpenNotifications={() => navigation.navigate('Notifications')}
      onOpenProfile={() => navigation.navigate('Profile')}
      fab={
        selectedIndex !== 3 ? (
          <TouchableOpacity
            style={styles.fab}
            onPress={() => navigation.navigate('ReportWizard')}
          >
            <Ionicons name="alert-circle" size={18} color="#FFFFFF" />
            <Text style={styles.fabText}>Report</Text>
          </TouchableOpacity>
        ) : null
      }
    >
      {selectedIndex === 0
        ? renderHome()
        : selectedIndex === 1
          ? renderCaseList(
              myActive,
              'No active reports',
              'Tap Report to report an injured or abandoned animal.',
            )
          : selectedIndex === 2
            ? renderCaseList(
                myHistory,
                'No rescue history yet',
                'Completed and cancelled reports will appear here.',
              )
            : <AdoptPetsContent />}
    </RoleShell>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 90 },
  greeting: { fontSize: 24, fontWeight: '700', color: AppColors.onSurface },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, marginBottom: 18 },
  locText: { flexShrink: 1, fontSize: 12.5, fontWeight: '600', color: AppColors.onSurfaceVariant },
  reportCta: {
    backgroundColor: AppColors.error,
    borderRadius: Radius.xl,
    padding: 22,
    alignItems: 'center',
    marginBottom: 22,
  },
  reportCtaTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: 0.8, marginTop: 8 },
  reportCtaSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, textAlign: 'center', marginTop: 4 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  quickCard: {
    width: '31%',
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 12,
    alignItems: 'center',
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickLabel: { fontSize: 11.5, fontWeight: '600', color: AppColors.onSurface, textAlign: 'center' },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.error,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.full,
  },
  fabText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
});

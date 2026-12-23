import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { VerificationBanner } from '../components/Badges';
import { RescueCaseCard } from '../components/CaseCard';
import { EmptyStateView, KpiCard, LoadingView, SectionHeader } from '../components/CommonUI';
import { NavTabItem, RoleShell } from '../components/RoleShell';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { MedicalRecordModel, RescueCaseModel } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';

type Props = NativeStackScreenProps<RootStackParamList, 'VeterinarianDashboard'>;

const TABS: NavTabItem[] = [
  { label: 'Overview', icon: 'grid-outline', selectedIcon: 'grid' },
  { label: 'Patients', icon: 'medkit-outline', selectedIcon: 'medkit' },
  { label: 'Records', icon: 'document-text-outline', selectedIcon: 'document-text' },
  { label: 'Completed', icon: 'checkmark-circle-outline', selectedIcon: 'checkmark-circle' },
];

export const VeterinarianDashboard: React.FC<Props> = ({ navigation }) => {
  const { currentUser, allCases, completedCases, refreshCases } = useAppState();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [records, setRecords] = useState<MedicalRecordModel[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoadingRecs(true);
    const res = await DatabaseService.fetchMedicalRecords({ vetId: currentUser?.id });
    setLoadingRecs(false);
    setRecords(res.data ?? []);
  }, [currentUser?.id]);

  useEffect(() => {
    loadRecords();
    const unsub = navigation.addListener('focus', () => {
      loadRecords();
    });
    return unsub;
  }, [loadRecords, navigation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshCases(), loadRecords()]);
    setRefreshing(false);
  };

  const pendingExam = allCases.filter(
    (c) => c.status === 'rescued' || (c.vetId === currentUser?.id && c.status !== 'medical' && c.status !== 'completed' && c.status !== 'cancelled'),
  );
  const underTreatment = allCases.filter((c) => c.status === 'medical');
  const patients = [...pendingExam, ...underTreatment];

  const openExam = (rc: RescueCaseModel) => {
    navigation.navigate('MedicalExam', { rescueCase: rc });
  };

  const renderOverview = () => (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {currentUser && !currentUser.isVerified ? (
        <VerificationBanner roleName="Veterinarian" />
      ) : null}

      <Text style={styles.greeting}>
        Good day, Dr. {currentUser?.name.split(' ')[0] ?? 'Vet'}
      </Text>
      <Text style={styles.sub}>Live clinical queue and treatment overview.</Text>

      <View style={styles.kpiGrid}>
        <KpiCard title="Pending Exam" value={`${pendingExam.length}`} icon="hourglass-outline" color={AppColors.secondary} />
        <KpiCard title="Under Treatment" value={`${underTreatment.length}`} icon="medkit-outline" color={AppColors.info} />
        <KpiCard title="My Records" value={`${records.length}`} icon="document-text-outline" color={AppColors.primary} />
        <KpiCard title="Completed" value={`${completedCases.length}`} icon="checkmark-circle-outline" color={AppColors.primaryContainer} />
      </View>

      <SectionHeader
        title="Patients Requiring Care"
        actionLabel="View All"
        onAction={() => setSelectedIndex(1)}
      />
      {patients.length === 0 ? (
        <EmptyStateView
          icon="medkit-outline"
          title="No patients waiting"
          message="Rescued animals needing examination will appear here automatically."
        />
      ) : (
        patients.slice(0, 5).map((rc) => (
          <RescueCaseCard
            key={rc.id}
            rescueCase={rc}
            onPress={() => openExam(rc)}
            footer={
              <TouchableOpacity style={styles.examBtn} onPress={() => openExam(rc)}>
                <Ionicons name="medkit-outline" size={16} color="#FFFFFF" />
                <Text style={styles.examBtnText}>
                  {rc.status === 'medical' ? 'Update Treatment' : 'Examine Patient'}
                </Text>
              </TouchableOpacity>
            }
          />
        ))
      )}
    </ScrollView>
  );

  return (
    <RoleShell
      roleLabel="Veterinarian Portal"
      tabs={TABS}
      selectedIndex={selectedIndex}
      onSelectTab={setSelectedIndex}
      onOpenNotifications={() => navigation.navigate('Notifications')}
      onOpenProfile={() => navigation.navigate('Profile')}
    >
      {selectedIndex === 0 ? (
        renderOverview()
      ) : selectedIndex === 1 ? (
        <FlatList
          data={patients}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="paw-outline"
              title="No active patients"
              message="Cases marked as Rescued or Medical Care will appear here."
            />
          }
          renderItem={({ item }) => (
            <RescueCaseCard
              rescueCase={item}
              onPress={() => openExam(item)}
              footer={
                <TouchableOpacity style={styles.examBtn} onPress={() => openExam(item)}>
                  <Text style={styles.examBtnText}>Examine / Record</Text>
                </TouchableOpacity>
              }
            />
          )}
        />
      ) : selectedIndex === 2 ? (
        loadingRecs ? (
          <LoadingView message="Loading medical records..." />
        ) : (
          <FlatList
            data={records}
            keyExtractor={(item) => item.id}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            contentContainerStyle={{ padding: 16, flexGrow: 1 }}
            ListEmptyComponent={
              <EmptyStateView
                icon="document-text-outline"
                title="No medical records yet"
                message="Examination notes, diagnoses, and prescriptions you add appear here."
              />
            }
            renderItem={({ item }) => (
              <View style={styles.recCard}>
                <Text style={styles.recTitle}>{item.diagnosis}</Text>
                <Text style={styles.recSub}>
                  {item.animalSpecies ?? 'Animal'} • {item.healthStatus.replace(/_/g, ' ').toUpperCase()}
                </Text>
                <Text style={styles.recDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
              </View>
            )}
          />
        )
      ) : (
        <FlatList
          data={completedCases}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="checkmark-circle-outline"
              title="No completed treatments"
              message="Completed rescues and treatments appear here."
            />
          }
          renderItem={({ item }) => (
            <RescueCaseCard rescueCase={item} onPress={() => openExam(item)} />
          )}
        />
      )}
    </RoleShell>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  greeting: { fontSize: 23, fontWeight: '700', color: AppColors.onSurface },
  sub: { fontSize: 13.5, color: AppColors.onSurfaceVariant, marginTop: 4, marginBottom: 18 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 22 },
  examBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  recCard: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  recTitle: { fontSize: 15, fontWeight: '700', color: AppColors.onSurface },
  recSub: { fontSize: 12.5, color: AppColors.onSurfaceVariant, marginTop: 4 },
  recDate: { fontSize: 11.5, color: AppColors.outline, marginTop: 4 },
});

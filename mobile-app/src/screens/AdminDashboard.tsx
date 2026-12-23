import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RescueCaseCard } from '../components/CaseCard';
import { EmptyStateView, KpiCard, LoadingView, SectionHeader } from '../components/CommonUI';
import { MonthlyRescueChart } from '../components/MonthlyRescueChart';
import { NavTabItem, RoleShell } from '../components/RoleShell';
import { AppConfig } from '../constants/config';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import {
  AdoptionApplicationModel,
  AuditLogModel,
  isCaseActive,
  RescueCaseModel,
  roleRequiresVerification,
  USER_ROLE_LABELS,
  UserModel,
  UserRole,
} from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';
import { NotificationService } from '../services/notificationService';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminDashboard'>;

const TABS: NavTabItem[] = [
  { label: 'Overview', icon: 'grid-outline', selectedIcon: 'grid' },
  { label: 'Cases', icon: 'folder-outline', selectedIcon: 'folder' },
  { label: 'Users', icon: 'people-outline', selectedIcon: 'people' },
  { label: 'Map', icon: 'map-outline', selectedIcon: 'map' },
  { label: 'More', icon: 'settings-outline', selectedIcon: 'settings' },
];

export const AdminDashboard: React.FC<Props> = ({ navigation }) => {
  const { allCases, activeCases, refreshCases, updateCaseStatus, assignRescuer } =
    useAppState();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [moreSection, setMoreSection] = useState<'settings' | 'adoptions' | 'audit'>('settings');
  const [users, setUsers] = useState<UserModel[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogModel[]>([]);
  const [adoptions, setAdoptions] = useState<AdoptionApplicationModel[]>([]);
  const [loadingExtra, setLoadingExtra] = useState(true);

  const [broadcastVisible, setBroadcastVisible] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bBody, setBBody] = useState('');

  const [assignCase, setAssignCase] = useState<RescueCaseModel | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoadingExtra(true);
    const [uRes, lRes, aRes] = await Promise.all([
      DatabaseService.fetchUsers(),
      DatabaseService.fetchAuditLogs(),
      DatabaseService.fetchAdoptionApplications(),
    ]);
    setLoadingExtra(false);
    setUsers(uRes.data ?? []);
    setAuditLogs(lRes.data ?? []);
    setAdoptions(aRes.data ?? []);
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const onRefresh = async () => {
    await Promise.all([refreshCases(), loadAdminData()]);
  };

  const handleBroadcast = async () => {
    if (!bTitle.trim() || !bBody.trim()) {
      Alert.alert('Validation', 'Title and message are required.');
      return;
    }
    let count = 0;
    for (const u of users) {
      const res = await NotificationService.createNotification({
        userId: u.id,
        title: bTitle.trim(),
        body: bBody.trim(),
        type: 'info',
      });
      if (res.isSuccess) count++;
    }
    setBroadcastVisible(false);
    setBTitle('');
    setBBody('');
    Alert.alert('Broadcast Sent', `Sent notification to ${count} user(s).`);
  };

  const emergencyCases = activeCases.filter(
    (c) => c.emergencyLevel === 'critical' || c.emergencyLevel === 'high',
  );
  const pendingReports = allCases.filter((c) => c.status === 'reported').length;
  const rescuers = users.filter((u) => u.role === 'rescuer' && u.isActive);

  const renderOverview = () => (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={loadingExtra} onRefresh={onRefresh} />}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>Admin Operations</Text>
          <Text style={styles.sub}>Live metrics across users, rescues, and shelters.</Text>
        </View>
        <TouchableOpacity style={styles.broadcastBtn} onPress={() => setBroadcastVisible(true)}>
          <Ionicons name="megaphone-outline" size={16} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 }}>Broadcast</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiGrid}>
        <KpiCard title="Total Users" value={`${users.length}`} icon="people" color={AppColors.primary} />
        <KpiCard title="Total Reports" value={`${allCases.length}`} subtitle={`${pendingReports} pending`} icon="paw" color={AppColors.info} />
        <KpiCard title="Active Cases" value={`${activeCases.length}`} icon="walk" color={AppColors.secondary} />
        <KpiCard title="Emergency" value={`${emergencyCases.length}`} icon="warning" color={AppColors.error} />
      </View>

      <MonthlyRescueChart cases={allCases} />

      <SectionHeader
        title={`Priority Queue (${emergencyCases.length})`}
        actionLabel="Manage All"
        onAction={() => setSelectedIndex(1)}
      />
      {emergencyCases.length === 0 ? (
        <EmptyStateView
          icon="shield-checkmark-outline"
          title="No urgent escalations"
          message="High and critical cases appear here immediately."
        />
      ) : (
        emergencyCases.slice(0, 5).map((rc) => (
          <RescueCaseCard
            key={rc.id}
            rescueCase={rc}
            onPress={() => navigation.navigate('CaseDetails', { rescueCase: rc })}
            footer={
              <View style={styles.rowBtns}>
                {rc.status === 'reported' ? (
                  <TouchableOpacity
                    style={styles.smallPrimaryBtn}
                    onPress={() =>
                      updateCaseStatus({
                        caseId: rc.id,
                        newStatus: 'verified',
                        notifyUserId: rc.reporterId,
                      })
                    }
                  >
                    <Text style={styles.smallBtnWhite}>Verify</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  style={styles.smallOutlineBtn}
                  onPress={() => setAssignCase(rc)}
                >
                  <Text style={styles.smallBtnPrimary}>Assign Rescuer</Text>
                </TouchableOpacity>
              </View>
            }
          />
        ))
      )}
    </ScrollView>
  );

  const renderUsers = () =>
    loadingExtra ? (
      <LoadingView message="Loading users..." />
    ) : (
      <FlatList
        data={users}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loadingExtra} onRefresh={loadAdminData} />}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        renderItem={({ item }) => (
          <View style={styles.userCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{item.name}</Text>
              <Text style={styles.userSub}>
                {item.email} • {USER_ROLE_LABELS[item.role]} • {item.city}
              </Text>
            </View>
            <TouchableOpacity
              style={{ padding: 6 }}
              onPress={async () => {
                const res = await DatabaseService.adminUpdateUser({
                  userId: item.id,
                  isVerified: !item.isVerified,
                });
                if (res.isSuccess) {
                  await NotificationService.createNotification({
                    userId: item.id,
                    title: !item.isVerified ? 'Account Verified' : 'Verification Updated',
                    body: !item.isVerified
                      ? `Your ${USER_ROLE_LABELS[item.role]} account has been verified.`
                      : 'Your verification status was updated by Admin.',
                    type: 'verification',
                  });
                  loadAdminData();
                } else {
                  Alert.alert('Error', res.error ?? 'Failed to update.');
                }
              }}
            >
              <Ionicons
                name={item.isVerified ? 'checkmark-circle' : 'checkmark-circle-outline'}
                size={24}
                color={item.isVerified ? AppColors.primary : AppColors.outline}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={{ padding: 6 }}
              onPress={() => {
                const roles: UserRole[] = ['citizen', 'rescuer', 'veterinarian', 'shelter', 'admin'];
                Alert.alert(
                  `Change Role (${item.name})`,
                  'Select new role:',
                  [
                    ...roles.map((r) => ({
                      text: USER_ROLE_LABELS[r],
                      onPress: async () => {
                        const res = await DatabaseService.adminUpdateUser({ userId: item.id, role: r });
                        if (res.isSuccess) loadAdminData();
                        else Alert.alert('Error', res.error ?? 'Failed.');
                      },
                    })),
                    { text: 'Cancel', style: 'cancel' },
                  ],
                );
              }}
            >
              <Ionicons name="shield-outline" size={22} color={AppColors.secondary} />
            </TouchableOpacity>
          </View>
        )}
      />
    );

  const renderMore = () => {
    const pendingVerify = users.filter((u) => !u.isVerified && roleRequiresVerification(u.role)).length;
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.subTabRow}>
          {(['settings', 'adoptions', 'audit'] as const).map((sec) => (
            <TouchableOpacity
              key={sec}
              style={[styles.subTab, moreSection === sec && styles.subTabActive]}
              onPress={() => setMoreSection(sec)}
            >
              <Text style={[styles.subTabText, moreSection === sec && { color: '#FFFFFF' }]}>
                {sec === 'settings' ? 'Settings' : sec === 'adoptions' ? 'Adoptions' : 'Audit Logs'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {moreSection === 'settings' ? (
          <ScrollView contentContainerStyle={styles.scroll}>
            <View style={styles.settingsCard}>
              <Text style={styles.settingTitle}>Supabase Endpoint</Text>
              <Text style={styles.settingSub}>{AppConfig.supabaseUrl}</Text>
            </View>
            <View style={styles.settingsCard}>
              <Text style={styles.settingTitle}>Staff Verification Queue</Text>
              <Text style={styles.settingSub}>
                {pendingVerify} rescuer/vet/shelter account(s) awaiting verification
              </Text>
              <TouchableOpacity style={styles.smallOutlineBtn} onPress={() => setSelectedIndex(2)}>
                <Text style={styles.smallBtnPrimary}>Review Users</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.settingsCard}>
              <Text style={styles.settingTitle}>Broadcast Alert</Text>
              <Text style={styles.settingSub}>Send an in-app announcement to all users</Text>
              <TouchableOpacity style={styles.smallPrimaryBtn} onPress={() => setBroadcastVisible(true)}>
                <Text style={styles.smallBtnWhite}>Compose Broadcast</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : moreSection === 'adoptions' ? (
          <FlatList
            data={adoptions}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, flexGrow: 1 }}
            ListEmptyComponent={
              <EmptyStateView icon="heart-outline" title="No adoption applications" message="Applications across shelters appear here." />
            }
            renderItem={({ item }) => (
              <View style={styles.userCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{item.animalName ?? 'Animal'} • {item.applicantName ?? 'Applicant'}</Text>
                  <Text style={styles.userSub}>{item.status.toUpperCase()} • {new Date(item.createdAt).toLocaleDateString()}</Text>
                </View>
              </View>
            )}
          />
        ) : (
          <FlatList
            data={auditLogs}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, flexGrow: 1 }}
            ListEmptyComponent={
              <EmptyStateView icon="shield-outline" title="No audit logs yet" message="Database actions are logged automatically." />
            }
            renderItem={({ item }) => (
              <View style={styles.userCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{item.action.toUpperCase()} • {item.entityType}</Text>
                  <Text style={styles.userSub}>
                    By {item.actorName ?? 'System'} • {new Date(item.createdAt).toLocaleString()}
                  </Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    );
  };

  return (
    <RoleShell
      roleLabel="Admin Console"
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
          data={allCases}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loadingExtra} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          renderItem={({ item }) => (
            <RescueCaseCard
              rescueCase={item}
              onPress={() => navigation.navigate('CaseDetails', { rescueCase: item })}
              footer={
                <View style={styles.rowBtns}>
                  {item.status === 'reported' ? (
                    <TouchableOpacity
                      style={styles.smallPrimaryBtn}
                      onPress={() =>
                        updateCaseStatus({ caseId: item.id, newStatus: 'verified', notifyUserId: item.reporterId })
                      }
                    >
                      <Text style={styles.smallBtnWhite}>Verify</Text>
                    </TouchableOpacity>
                  ) : null}
                  {isCaseActive(item.status) ? (
                    <TouchableOpacity style={styles.smallOutlineBtn} onPress={() => setAssignCase(item)}>
                      <Text style={styles.smallBtnPrimary}>Assign Rescuer</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              }
            />
          )}
        />
      ) : selectedIndex === 2 ? (
        renderUsers()
      ) : selectedIndex === 3 ? (
        <MapView
          style={{ flex: 1 }}
          initialRegion={{
            latitude: activeCases[0]?.latitude || 20.5937,
            longitude: activeCases[0]?.longitude || 78.9629,
            latitudeDelta: activeCases.length > 0 ? 0.2 : 12,
            longitudeDelta: activeCases.length > 0 ? 0.2 : 12,
          }}
        >
          {activeCases
            .filter((c) => c.latitude !== 0 || c.longitude !== 0)
            .map((rc) => (
              <Marker
                key={rc.id}
                coordinate={{ latitude: rc.latitude, longitude: rc.longitude }}
                title={`${rc.displayCode} • ${rc.animal.species}`}
                pinColor={rc.emergencyLevel === 'critical' ? AppColors.error : AppColors.primary}
                onCalloutPress={() => navigation.navigate('CaseDetails', { rescueCase: rc })}
              />
            ))}
        </MapView>
      ) : (
        renderMore()
      )}

      {/* Broadcast Modal */}
      <Modal visible={broadcastVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Broadcast Notification</Text>
            <TextInput style={styles.input} value={bTitle} onChangeText={setBTitle} placeholder="Title" />
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              value={bBody}
              onChangeText={setBBody}
              multiline
              placeholder="Message"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setBroadcastVisible(false)} style={{ padding: 10 }}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallPrimaryBtn} onPress={handleBroadcast}>
                <Text style={styles.smallBtnWhite}>Send to All</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Assign Rescuer Modal */}
      <Modal visible={Boolean(assignCase)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Assign Rescuer • {assignCase?.displayCode}</Text>
            <ScrollView style={{ maxHeight: 260 }}>
              {rescuers.length === 0 ? (
                <Text>No rescuers available.</Text>
              ) : (
                rescuers.map((r) => (
                  <TouchableOpacity
                    key={r.id}
                    style={styles.userCard}
                    onPress={async () => {
                      if (!assignCase) return;
                      const res = await assignRescuer({
                        caseId: assignCase.id,
                        rescuerId: r.id,
                        reporterId: assignCase.reporterId,
                      });
                      setAssignCase(null);
                      if (res.isFailure) Alert.alert('Error', res.error ?? 'Failed.');
                      else Alert.alert('Assigned', `Assigned to ${r.name}`);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.userName}>{r.name}</Text>
                      <Text style={styles.userSub}>
                        {r.city} • {r.isAvailable ? 'Online' : 'Offline'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={AppColors.primary} />
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <TouchableOpacity onPress={() => setAssignCase(null)} style={{ alignSelf: 'flex-end', marginTop: 10 }}>
              <Text style={{ color: AppColors.primary, fontWeight: '700' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </RoleShell>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  heading: { fontSize: 22, fontWeight: '700', color: AppColors.onSurface },
  sub: { fontSize: 12.5, color: AppColors.onSurfaceVariant, marginTop: 2 },
  broadcastBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  rowBtns: { flexDirection: 'row', gap: 8 },
  smallPrimaryBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
  },
  smallOutlineBtn: {
    borderWidth: 1,
    borderColor: AppColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
  },
  smallBtnWhite: { color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 },
  smallBtnPrimary: { color: AppColors.primary, fontWeight: '700', fontSize: 12.5 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 12,
    marginBottom: 10,
  },
  userName: { fontSize: 14.5, fontWeight: '700', color: AppColors.onSurface },
  userSub: { fontSize: 12, color: AppColors.onSurfaceVariant, marginTop: 2 },
  subTabRow: { flexDirection: 'row', gap: 8, padding: 12, paddingBottom: 4 },
  subTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    alignItems: 'center',
    backgroundColor: AppColors.surfaceContainerLowest,
  },
  subTabActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  subTabText: { fontSize: 12.5, fontWeight: '700', color: AppColors.onSurface },
  settingsCard: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 16,
    marginBottom: 12,
    gap: 6,
  },
  settingTitle: { fontSize: 15, fontWeight: '700', color: AppColors.onSurface },
  settingSub: { fontSize: 12.5, color: AppColors.onSurfaceVariant },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 20,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: AppColors.onSurface, marginBottom: 12 },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
});

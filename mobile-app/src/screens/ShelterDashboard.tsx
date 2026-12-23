import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { VerificationBanner } from '../components/Badges';
import { EmptyStateView, ErrorStateView, KpiCard, LoadingView, SectionHeader } from '../components/CommonUI';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { NavTabItem, RoleShell } from '../components/RoleShell';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { AdoptionApplicationModel, AnimalModel, ShelterModel } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';
import { NotificationService } from '../services/notificationService';

type Props = NativeStackScreenProps<RootStackParamList, 'ShelterDashboard'>;

const TABS: NavTabItem[] = [
  { label: 'Overview', icon: 'grid-outline', selectedIcon: 'grid' },
  { label: 'Animals', icon: 'paw-outline', selectedIcon: 'paw' },
  { label: 'Adoptions', icon: 'heart-outline', selectedIcon: 'heart' },
  { label: 'Shelter', icon: 'home-outline', selectedIcon: 'home' },
];

export const ShelterDashboard: React.FC<Props> = ({ navigation }) => {
  const { currentUser, allCases, updateCaseStatus } = useAppState();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [animals, setAnimals] = useState<AnimalModel[]>([]);
  const [applications, setApplications] = useState<AdoptionApplicationModel[]>([]);
  const [shelters, setShelters] = useState<ShelterModel[]>([]);
  const [transfers, setTransfers] = useState<
    {
      id: string;
      animalId: string;
      fromShelterId?: string | null;
      toShelterId: string;
      status: string;
      reason?: string | null;
      createdAt: string;
      animalName?: string | null;
      animalSpecies?: string | null;
    }[]
  >([]);
  const [myShelter, setMyShelter] = useState<ShelterModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [aRes, appRes, sRes, tRes] = await Promise.all([
      DatabaseService.fetchAnimals({ shelterId: currentUser?.id }),
      DatabaseService.fetchAdoptionApplications({ shelterId: currentUser?.id }),
      DatabaseService.fetchShelters(),
      currentUser?.id
        ? DatabaseService.fetchAnimalTransfers(currentUser.id)
        : Promise.resolve({ isFailure: false, data: [] }),
    ]);
    setLoading(false);
    if (aRes.isFailure && appRes.isFailure && sRes.isFailure) {
      setError(aRes.error ?? appRes.error ?? sRes.error ?? 'Failed to load shelter data.');
      return;
    }
    setAnimals(aRes.data ?? []);
    setApplications(appRes.data ?? []);
    setTransfers(tRes.data ?? []);
    const allS = sRes.data ?? [];
    setShelters(allS);
    setMyShelter(allS.find((s) => s.ownerId === currentUser?.id) ?? null);
  }, [currentUser?.id]);

  useEffect(() => {
    loadData();
    const unsub = navigation.addListener('focus', () => loadData());
    return unsub;
  }, [loadData, navigation]);

  const handleReviewApp = async (
    app: AdoptionApplicationModel,
    decision: 'approved' | 'rejected',
  ) => {
    if (!currentUser) return;
    const res = await DatabaseService.reviewAdoptionApplication({
      applicationId: app.id,
      animalId: app.animalId,
      decision,
      reviewedBy: currentUser.id,
      notes: decision === 'approved' ? 'Approved by shelter.' : 'Declined by shelter.',
    });
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Failed to update application.');
      return;
    }
    await NotificationService.createNotification({
      userId: app.applicantId,
      title: `Adoption Application ${decision.toUpperCase()}`,
      body: `Your application for ${app.animalName ?? 'the pet'} was ${decision}.`,
      type: 'adoption',
    });
    Alert.alert('Updated', `Application ${decision}!`);
    loadData();
  };

  const handleTransfer = (animal: AnimalModel) => {
    const others = shelters.filter((s) => s.ownerId !== animal.shelterId);
    if (others.length === 0) {
      Alert.alert('Unavailable', 'No other partner shelters available for transfer.');
      return;
    }
    const target = others[0];
    Alert.alert('Transfer Animal', `Request transfer of ${animal.name} to ${target.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Transfer',
        onPress: async () => {
          if (!currentUser) return;
          const res = await DatabaseService.requestAnimalTransfer({
            animalId: animal.id,
            fromShelterId: animal.shelterId,
            toShelterId: target.ownerId,
            requestedBy: currentUser.id,
            reason: 'Shelter capacity & care transfer',
          });
          if (res.isFailure) {
            Alert.alert('Error', res.error ?? 'Transfer failed.');
          } else {
            Alert.alert('Sent', 'Transfer request sent!');
          }
        },
      },
    ]);
  };

  const currentCount = animals.filter((a) => a.status !== 'Adopted').length;
  const cap = myShelter?.totalCapacity ?? 0;
  const occupancyPct = cap > 0 ? `${Math.min(100, Math.round((currentCount / cap) * 100))}%` : 'Set cap.';
  const adoptionReady = animals.filter((a) => a.isAvailableForAdoption).length;
  const pendingApps = applications.filter((a) => a.status === 'pending').length;
  const incomingHandoffs = allCases.filter(
    (c) => c.shelterId === currentUser?.id && c.status !== 'completed' && c.status !== 'cancelled',
  );
  const pendingTransfers = transfers.filter(
    (t) => t.toShelterId === currentUser?.id && t.status === 'pending',
  );

  const renderAnimalCard = (a: AnimalModel) => (
    <TouchableOpacity
      key={a.id}
      style={styles.animalCard}
      onPress={() => navigation.navigate('ShelterAnimalForm', { existingAnimal: a })}
    >
      <View style={styles.thumbBox}>
        {a.photos[0] ? (
          <Image source={{ uri: a.photos[0] }} style={styles.thumb} />
        ) : (
          <Ionicons name="paw" size={24} color={AppColors.primary} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.animalTitle}>
          {a.name} • {a.species}
        </Text>
        <Text style={styles.animalSub}>
          {a.status} • {a.healthStatus.replace(/_/g, ' ')}
          {a.isAvailableForAdoption ? ' • Adoptable' : ''}
        </Text>
      </View>
      <TouchableOpacity onPress={() => handleTransfer(a)} style={{ padding: 6 }}>
        <Ionicons name="swap-horizontal-outline" size={20} color={AppColors.secondary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <RoleShell
      roleLabel="Shelter Portal"
      tabs={TABS}
      selectedIndex={selectedIndex}
      onSelectTab={setSelectedIndex}
      onOpenNotifications={() => navigation.navigate('Notifications')}
      onOpenProfile={() => navigation.navigate('Profile')}
      fab={
        selectedIndex === 0 || selectedIndex === 1 ? (
          <TouchableOpacity
            style={styles.fab}
            onPress={() => navigation.navigate('ShelterAnimalForm', {})}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.fabText}>Intake</Text>
          </TouchableOpacity>
        ) : null
      }
    >
      {loading ? (
        <LoadingView message="Loading shelter data..." />
      ) : error ? (
        <ErrorStateView message={error} onRetry={loadData} />
      ) : selectedIndex === 0 ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
        >
          {currentUser && !currentUser.isVerified ? (
            <VerificationBanner roleName="Shelter" />
          ) : null}
          <Text style={styles.heading}>{myShelter?.name ?? 'Shelter Dashboard'}</Text>
          <Text style={styles.sub}>{new Date().toDateString()}</Text>

          <View style={styles.kpiGrid}>
            <KpiCard title="Animals In Care" value={`${currentCount}`} icon="paw" color={AppColors.primary} />
            <KpiCard title="Occupancy" value={occupancyPct} subtitle={cap > 0 ? `${currentCount}/${cap}` : 'Configure'} icon="business-outline" color={AppColors.secondary} />
            <KpiCard title="Adoption Ready" value={`${adoptionReady}`} icon="heart-outline" color={AppColors.primaryContainer} />
            <KpiCard title="Pending Apps" value={`${pendingApps}`} icon="document-text-outline" color={AppColors.info} />
          </View>

          <SectionHeader
            title="Recent Intakes"
            actionLabel="Add Animal"
            onAction={() => navigation.navigate('ShelterAnimalForm', {})}
          />
          {incomingHandoffs.length > 0 ? (
            <>
              <SectionHeader title={`Incoming Handoffs (${incomingHandoffs.length})`} />
              {incomingHandoffs.map((rc) => (
                <View key={rc.id} style={styles.appCard}>
                  <Text style={styles.animalTitle}>
                    {rc.animal.species} • {rc.displayCode}
                  </Text>
                  <Text style={styles.animalSub}>
                    {rc.animal.condition} • Status: {rc.status}
                  </Text>
                  <View style={styles.appActions}>
                    <TouchableOpacity
                      style={styles.approveBtn}
                      onPress={async () => {
                        await updateCaseStatus({
                          caseId: rc.id,
                          newStatus: 'completed',
                          notifyUserId: rc.reporterId,
                          notifyMessage: `Animal in ${rc.displayCode} has been admitted to ${myShelter?.name ?? 'shelter'}.`,
                        });
                        loadData();
                      }}
                    >
                      <Text style={styles.btnTextWhite}>Confirm Intake</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </>
          ) : null}

          {pendingTransfers.length > 0 ? (
            <>
              <SectionHeader title={`Incoming Transfers (${pendingTransfers.length})`} />
              {pendingTransfers.map((tr) => (
                <View key={tr.id} style={styles.appCard}>
                  <Text style={styles.animalTitle}>
                    {tr.animalName ?? 'Animal'} ({tr.animalSpecies ?? ''})
                  </Text>
                  <Text style={styles.animalSub}>{tr.reason ?? 'Shelter transfer request'}</Text>
                  <View style={styles.appActions}>
                    <TouchableOpacity
                      style={styles.approveBtn}
                      onPress={async () => {
                        if (!currentUser) return;
                        await DatabaseService.respondToAnimalTransfer({
                          transferId: tr.id,
                          animalId: tr.animalId,
                          toShelterId: currentUser.id,
                          decision: 'approved',
                        });
                        loadData();
                      }}
                    >
                      <Text style={styles.btnTextWhite}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={async () => {
                        if (!currentUser) return;
                        await DatabaseService.respondToAnimalTransfer({
                          transferId: tr.id,
                          animalId: tr.animalId,
                          toShelterId: currentUser.id,
                          decision: 'rejected',
                        });
                        loadData();
                      }}
                    >
                      <Text style={styles.rejectText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </>
          ) : null}

          {animals.length === 0 ? (
            <EmptyStateView
              icon="paw-outline"
              title="No animals registered"
              message="Start by adding your first rescued animal intake."
              actionLabel="New Animal Intake"
              onAction={() => navigation.navigate('ShelterAnimalForm', {})}
            />
          ) : (
            animals.slice(0, 5).map(renderAnimalCard)
          )}
        </ScrollView>
      ) : selectedIndex === 1 ? (
        <FlatList
          data={animals}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 90, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="paw-outline"
              title="No animals in shelter"
              message="Tap + Intake to record a new animal."
            />
          }
          renderItem={({ item }) => renderAnimalCard(item)}
        />
      ) : selectedIndex === 2 ? (
        <FlatList
          data={applications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="heart-outline"
              title="No adoption applications yet"
              message="Citizen applications for your adoptable animals appear here."
            />
          }
          renderItem={({ item }) => (
            <View style={styles.appCard}>
              <View style={styles.appTop}>
                <Text style={styles.animalTitle}>
                  {item.animalName ?? 'Animal'} ({item.animalSpecies ?? ''})
                </Text>
                <Text style={styles.appStatus}>{item.status.toUpperCase()}</Text>
              </View>
              <Text style={styles.animalSub}>
                Applicant: {item.applicantName ?? 'Citizen'} • {item.applicantPhone ?? ''}
              </Text>
              <Text style={styles.animalSub}>
                {item.livingSituation} • {item.applicantAddress}
              </Text>
              <Text style={{ marginTop: 6, fontSize: 13 }}>{item.reasonForAdoption}</Text>
              {item.status === 'pending' || item.status === 'under_review' ? (
                <View style={styles.appActions}>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={() => handleReviewApp(item, 'approved')}
                  >
                    <Text style={styles.btnTextWhite}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={() => handleReviewApp(item, 'rejected')}
                  >
                    <Text style={styles.rejectText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          )}
        />
      ) : (
        <ShelterProfileForm existing={myShelter} onSaved={loadData} />
      )}
    </RoleShell>
  );
};

const ShelterProfileForm: React.FC<{
  existing: ShelterModel | null;
  onSaved: () => void;
}> = ({ existing, onSaved }) => {
  const { currentUser } = useAppState();
  const [name, setName] = useState(existing?.name ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [city, setCity] = useState(existing?.city ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [capacity, setCapacity] = useState(String(existing?.totalCapacity ?? 25));
  const [desc, setDesc] = useState(existing?.description ?? '');
  const [lat, setLat] = useState<number | null>(existing?.latitude ?? null);
  const [lng, setLng] = useState<number | null>(existing?.longitude ?? null);
  const [showMap, setShowMap] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!currentUser || !name.trim() || !address.trim() || !city.trim()) {
      Alert.alert('Validation', 'Name, address, and city are required.');
      return;
    }
    setSaving(true);
    const res = await DatabaseService.saveShelter(
      {
        id: existing?.id ?? '',
        ownerId: currentUser.id,
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        phone: phone.trim(),
        email: email.trim(),
        description: desc.trim(),
        latitude: lat,
        longitude: lng,
        totalCapacity: Math.max(1, Number(capacity) || 25),
        currentOccupancy: existing?.currentOccupancy ?? 0,
      },
      Boolean(existing),
    );
    setSaving(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not save shelter.');
    } else {
      Alert.alert('Saved', 'Shelter profile saved!');
      onSaved();
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.heading}>
        {existing ? 'Shelter Profile' : 'Register Your Shelter'}
      </Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Shelter Name" />
      <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="Address" />
      <TouchableOpacity style={styles.mapBtn} onPress={() => setShowMap(true)}>
        <Ionicons name="map-outline" size={18} color={AppColors.primary} />
        <Text style={{ color: AppColors.primary, fontWeight: '600' }}>
          {lat != null && lng != null
            ? `Pinned: ${lat.toFixed(4)}, ${lng.toFixed(4)}`
            : 'Pin Shelter Location on Map'}
        </Text>
      </TouchableOpacity>
      <TextInput style={styles.input} value={city} onChangeText={setCity} placeholder="City" />
      <TextInput style={styles.input} value={capacity} onChangeText={setCapacity} keyboardType="numeric" placeholder="Total Capacity" />
      <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Contact Phone" />
      <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="Contact Email" />
      <TextInput
        style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
        value={desc}
        onChangeText={setDesc}
        multiline
        placeholder="About the Shelter"
      />
      <TouchableOpacity style={styles.saveBtn} disabled={saving} onPress={handleSave}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnTextWhite}>Save Shelter Profile</Text>}
      </TouchableOpacity>

      <LocationPickerModal
        visible={showMap}
        initialLat={lat}
        initialLng={lng}
        initialAddress={address}
        onClose={() => setShowMap(false)}
        onConfirm={(res) => {
          setLat(res.latitude);
          setLng(res.longitude);
          if (!address.trim()) setAddress(res.address);
          setShowMap(false);
        }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 90 },
  heading: { fontSize: 22, fontWeight: '700', color: AppColors.onSurface, marginBottom: 4 },
  sub: { fontSize: 13, color: AppColors.onSurfaceVariant, marginBottom: 16 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  animalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 12,
    marginBottom: 10,
  },
  thumbBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.sm,
    backgroundColor: AppColors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: { width: '100%', height: '100%' },
  animalTitle: { fontSize: 14.5, fontWeight: '700', color: AppColors.onSurface },
  animalSub: { fontSize: 12, color: AppColors.onSurfaceVariant, marginTop: 2 },
  appCard: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  appTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  appStatus: { fontSize: 11, fontWeight: '700', color: AppColors.primary },
  appActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  approveBtn: {
    flex: 1,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  rejectBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: AppColors.error,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  rejectText: { color: AppColors.error, fontWeight: '700' },
  btnTextWhite: { color: '#FFFFFF', fontWeight: '700' },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.full,
  },
  fabText: { color: '#FFFFFF', fontWeight: '700' },
  input: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 10,
  },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 12,
    marginTop: 10,
  },
  saveBtn: {
    marginTop: 16,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
});

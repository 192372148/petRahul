import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyStateView, ErrorStateView, LoadingView } from '../components/CommonUI';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { AdoptionApplicationModel, AnimalModel } from '../models/types';
import { DatabaseService } from '../services/databaseService';

export const AdoptPetsContent: React.FC = () => {
  const { currentUser } = useAppState();
  const [animals, setAnimals] = useState<AnimalModel[]>([]);
  const [myApps, setMyApps] = useState<AdoptionApplicationModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speciesFilter, setSpeciesFilter] = useState('All');
  const [showMyRequests, setShowMyRequests] = useState(false);

  const [applyTarget, setApplyTarget] = useState<AnimalModel | null>(null);
  const [address, setAddress] = useState('');
  const [living, setLiving] = useState('');
  const [experience, setExperience] = useState('');
  const [hasOtherPets, setHasOtherPets] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [aRes, appRes] = await Promise.all([
      DatabaseService.fetchAnimals({ adoptionOnly: true }),
      currentUser
        ? DatabaseService.fetchAdoptionApplications({ applicantId: currentUser.id })
        : Promise.resolve(null),
    ]);
    setLoading(false);
    if (aRes.isFailure) {
      setError(aRes.error ?? 'Failed to load adoptable animals.');
    } else {
      setAnimals(aRes.data ?? []);
    }
    if (appRes?.isSuccess && appRes.data) {
      setMyApps(appRes.data);
    }
  }, [currentUser]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApply = async () => {
    if (!applyTarget || !currentUser) return;
    if (!address.trim() || !living.trim() || !reason.trim()) {
      Alert.alert('Validation', 'Please enter your address, living situation, and reason.');
      return;
    }
    setSubmitting(true);
    const res = await DatabaseService.submitAdoptionApplication({
      animalId: applyTarget.id,
      applicantId: currentUser.id,
      shelterId: applyTarget.shelterId,
      applicantAddress: address.trim(),
      livingSituation: living.trim(),
      experience: experience.trim(),
      hasOtherPets,
      reasonForAdoption: reason.trim(),
    });
    setSubmitting(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not submit application.');
      return;
    }
    setApplyTarget(null);
    setAddress('');
    setLiving('');
    setExperience('');
    setReason('');
    setHasOtherPets(false);
    Alert.alert('Submitted', 'Adoption application submitted!');
    load();
  };

  if (loading) return <LoadingView message="Loading pets..." />;
  if (error) return <ErrorStateView message={error} onRetry={load} />;

  const filtered =
    speciesFilter === 'All'
      ? animals
      : animals.filter((a) => a.species.toLowerCase() === speciesFilter.toLowerCase());

  return (
    <View style={styles.root}>
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, !showMyRequests && styles.toggleActive]}
          onPress={() => setShowMyRequests(false)}
        >
          <Text style={[styles.toggleText, !showMyRequests && { color: '#FFFFFF' }]}>
            Available Pets
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, showMyRequests && styles.toggleActive]}
          onPress={() => setShowMyRequests(true)}
        >
          <Text style={[styles.toggleText, showMyRequests && { color: '#FFFFFF' }]}>
            My Requests ({myApps.length})
          </Text>
        </TouchableOpacity>
      </View>

      {showMyRequests ? (
        <FlatList
          data={myApps}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="document-text-outline"
              title="No adoption requests yet"
              message="Applications you submit will show their review status here."
            />
          }
          renderItem={({ item }) => (
            <View style={styles.reqCard}>
              <View style={styles.reqTop}>
                <Text style={styles.reqTitle}>
                  {item.animalName ?? 'Animal'} ({item.animalSpecies ?? ''})
                </Text>
                <View style={styles.statusChip}>
                  <Text style={styles.statusChipText}>{item.status.toUpperCase()}</Text>
                </View>
              </View>
              <Text style={styles.reqSub}>
                Submitted {new Date(item.createdAt).toLocaleDateString()}
              </Text>
              {item.reviewNotes ? (
                <Text style={styles.reqNote}>Note: {item.reviewNotes}</Text>
              ) : null}
            </View>
          )}
        />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 50 }}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}
          >
            {['All', 'Dog', 'Cat', 'Bird', 'Other'].map((sp) => {
              const active = speciesFilter === sp;
              return (
                <TouchableOpacity
                  key={sp}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setSpeciesFilter(sp)}
                >
                  <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{sp}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            numColumns={2}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
            ListEmptyComponent={
              <EmptyStateView
                icon="heart-outline"
                title="No pets available yet"
                message="Shelters will list recovered animals ready for adoption here."
              />
            }
            renderItem={({ item }) => (
              <View style={styles.petCard}>
                <View style={styles.petPhotoBox}>
                  {item.photos[0] ? (
                    <Image source={{ uri: item.photos[0] }} style={styles.petPhoto} />
                  ) : (
                    <Ionicons name="paw" size={40} color={AppColors.primary} />
                  )}
                </View>
                <View style={styles.petInfo}>
                  <Text style={styles.petName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.petMeta}>
                    {item.species}
                    {item.age ? ` • ${item.age}` : ''}
                  </Text>
                  <TouchableOpacity
                    style={styles.adoptBtn}
                    onPress={() => setApplyTarget(item)}
                  >
                    <Text style={styles.adoptBtnText}>Adopt</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          />
        </>
      )}

      <Modal visible={Boolean(applyTarget)} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Adopt {applyTarget?.name}</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              placeholder="Home Address"
            />
            <TextInput
              style={styles.input}
              value={living}
              onChangeText={setLiving}
              placeholder="Living Situation (House / Apartment)"
            />
            <TextInput
              style={styles.input}
              value={experience}
              onChangeText={setExperience}
              placeholder="Pet Experience (Optional)"
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>I have other pets at home</Text>
              <Switch value={hasOtherPets} onValueChange={setHasOtherPets} />
            </View>
            <TextInput
              style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
              value={reason}
              onChangeText={setReason}
              multiline
              placeholder="Why would you like to adopt?"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setApplyTarget(null)}>
                <Text style={{ color: AppColors.onSurfaceVariant, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                disabled={submitting}
                onPress={handleApply}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  {submitting ? 'Submitting...' : 'Submit'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export const AdoptPetsScreen: React.FC = () => <AdoptPetsContent />;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AppColors.background },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    alignItems: 'center',
    backgroundColor: AppColors.surfaceContainerLowest,
  },
  toggleActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  toggleText: { fontSize: 13, fontWeight: '700', color: AppColors.onSurface },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: AppColors.onSurface },
  petCard: {
    flex: 1,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    overflow: 'hidden',
  },
  petPhotoBox: {
    height: 125,
    backgroundColor: AppColors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  petPhoto: { width: '100%', height: '100%' },
  petInfo: { padding: 12 },
  petName: { fontSize: 15, fontWeight: '700', color: AppColors.onSurface },
  petMeta: { fontSize: 12, color: AppColors.onSurfaceVariant, marginTop: 2 },
  adoptBtn: {
    marginTop: 10,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  adoptBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  reqCard: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  reqTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reqTitle: { fontSize: 15, fontWeight: '700', color: AppColors.onSurface },
  statusChip: {
    backgroundColor: AppColors.surfaceContainerLow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  statusChipText: { fontSize: 10.5, fontWeight: '700', color: AppColors.primary },
  reqSub: { fontSize: 12, color: AppColors.onSurfaceVariant, marginTop: 4 },
  reqNote: { fontSize: 12.5, color: AppColors.onSurface, marginTop: 6 },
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
  modalTitle: { fontSize: 18, fontWeight: '700', color: AppColors.onSurface, marginBottom: 12 },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  switchLabel: { fontSize: 13.5, color: AppColors.onSurface },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10 },
  submitBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
});

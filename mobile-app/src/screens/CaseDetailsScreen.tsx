import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EmergencyBadge, RescueStatusBadge } from '../components/Badges';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import {
  canCitizenCancel,
  getWorkflowStep,
  isOpenForRescuer,
  RESCUE_STATUS_LABELS,
  RescueStatus,
  ShelterModel,
  UserModel,
} from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';
import { LocationService } from '../services/locationService';
import { StorageService } from '../services/storageService';

type Props = NativeStackScreenProps<RootStackParamList, 'CaseDetails'>;

const TIMELINE_STEPS: RescueStatus[] = [
  'reported',
  'verified',
  'assigned',
  'accepted',
  'inProgress',
  'rescued',
  'completed',
];

export const CaseDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { currentUser, allCases, updateCaseStatus, assignRescuer, rejectRescueCase } =
    useAppState();
  const initialCase = route.params.rescueCase;
  const rc = allCases.find((c) => c.id === initialCase.id) ?? initialCase;

  const [working, setWorking] = useState(false);
  const [notesModal, setNotesModal] = useState(false);
  const [notesText, setNotesText] = useState(rc.rescueNotes ?? '');
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [proofName, setProofName] = useState('proof.jpg');

  const [feedbackModal, setFeedbackModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [vetModal, setVetModal] = useState(false);
  const [vets, setVets] = useState<UserModel[]>([]);
  const [shelterModal, setShelterModal] = useState(false);
  const [shelters, setShelters] = useState<ShelterModel[]>([]);

  const openVetReferral = async () => {
    setWorking(true);
    const res = await DatabaseService.fetchUsers('veterinarian');
    setWorking(false);
    if (res.isFailure || !res.data || res.data.length === 0) {
      Alert.alert('No Veterinarians', res.error ?? 'No active veterinarians found.');
      return;
    }
    setVets(res.data);
    setVetModal(true);
  };

  const openShelterHandoff = async () => {
    setWorking(true);
    const res = await DatabaseService.fetchShelters();
    setWorking(false);
    if (res.isFailure || !res.data || res.data.length === 0) {
      Alert.alert('No Shelters', res.error ?? 'No registered shelters found.');
      return;
    }
    setShelters(res.data);
    setShelterModal(true);
  };

  const isCitizenOwner = currentUser?.id === rc.reporterId;
  const isAssignedRescuer = currentUser?.id === rc.rescuerId;
  const isRescuer = currentUser?.role === 'rescuer';
  const isVet = currentUser?.role === 'veterinarian';
  const isAdmin = currentUser?.role === 'admin';
  const canChat = isCitizenOwner || isAssignedRescuer || isVet || isAdmin;
  const hasCoords = rc.latitude !== 0 || rc.longitude !== 0;

  const changeStatus = async (next: RescueStatus) => {
    setWorking(true);
    const res = await updateCaseStatus({
      caseId: rc.id,
      newStatus: next,
      notifyUserId: rc.reporterId !== currentUser?.id ? rc.reporterId : rc.rescuerId,
      notifyMessage: `Case ${rc.displayCode} moved to ${RESCUE_STATUS_LABELS[next]}.`,
    });
    setWorking(false);
    if (res.isFailure) Alert.alert('Error', res.error ?? 'Failed to update status.');
  };

  const handleSaveProof = async () => {
    setWorking(true);
    const urls = [...rc.rescueProofUrls];
    if (proofUri) {
      const up = await StorageService.uploadRescueMedia({
        uri: proofUri,
        fileName: proofName,
        folder: `proofs/${rc.id}`,
      });
      if (up.isFailure || !up.data) {
        setWorking(false);
        Alert.alert('Upload Failed', up.error ?? 'Could not upload proof photo.');
        return;
      }
      urls.push(up.data);
    }
    const res = await updateCaseStatus({
      caseId: rc.id,
      newStatus: rc.status,
      rescueNotes: notesText.trim(),
      rescueProofUrls: urls,
    });
    setWorking(false);
    setNotesModal(false);
    setProofUri(null);
    if (res.isFailure) Alert.alert('Error', res.error ?? 'Could not save notes.');
    else Alert.alert('Saved', 'Rescue notes and photo updated.');
  };

  const stepIdx = getWorkflowStep(rc.status);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.badgeRow}>
        <EmergencyBadge level={rc.emergencyLevel} />
        <RescueStatusBadge status={rc.status} />
        {canChat ? (
          <TouchableOpacity
            style={styles.chatChip}
            onPress={() => navigation.navigate('RescueChat', { rescueCase: rc })}
          >
            <Ionicons name="chatbubble-outline" size={14} color={AppColors.primary} />
            <Text style={styles.chatChipText}>Case Chat</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <Text style={styles.title}>
        {rc.animal.condition} {rc.animal.species}
      </Text>
      <Text style={styles.sub}>
        {rc.displayCode} • Reported {new Date(rc.reportedAt).toLocaleString()}
      </Text>

      {rc.description ? (
        <View style={styles.box}>
          <Text>{rc.description}</Text>
        </View>
      ) : null}

      {rc.mediaUrls.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Reported Media</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {rc.mediaUrls.map((url, idx) => {
              const isVid = url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.mov');
              return isVid ? (
                <TouchableOpacity
                  key={`${url}-${idx}`}
                  style={styles.videoTile}
                  onPress={() => Linking.openURL(url)}
                >
                  <Ionicons name="play-circle" size={34} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 11 }}>Play Video</Text>
                </TouchableOpacity>
              ) : (
                <Image key={`${url}-${idx}`} source={{ uri: url }} style={styles.mediaImg} />
              );
            })}
          </ScrollView>
        </>
      ) : null}

      {rc.rescueProofUrls.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Rescue Proof Photos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {rc.rescueProofUrls.map((url, idx) => (
              <Image key={`${url}-${idx}`} source={{ uri: url }} style={styles.mediaImg} />
            ))}
          </ScrollView>
        </>
      ) : null}

      {rc.rescueNotes ? (
        <View style={styles.box}>
          <Text style={{ fontWeight: '700', marginBottom: 4 }}>Rescue Notes</Text>
          <Text>{rc.rescueNotes}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Location</Text>
      <Text style={{ color: AppColors.onSurfaceVariant, marginBottom: 8 }}>
        {rc.locationAddress}
      </Text>

      {hasCoords ? (
        <>
          <View style={styles.mapWrap}>
            <MapView
              style={{ flex: 1 }}
              initialRegion={{
                latitude: rc.latitude,
                longitude: rc.longitude,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
              }}
            >
              <Marker
                coordinate={{ latitude: rc.latitude, longitude: rc.longitude }}
                pinColor={AppColors.error}
              />
            </MapView>
          </View>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() =>
              LocationService.openExternalNavigation(rc.latitude, rc.longitude, rc.displayCode)
            }
          >
            <Ionicons name="navigate-outline" size={18} color={AppColors.primary} />
            <Text style={styles.outlineBtnText}>Navigate to Location</Text>
          </TouchableOpacity>
        </>
      ) : null}

      <Text style={styles.sectionTitle}>Rescue Progress</Text>
      {rc.status === 'cancelled' ? (
        <View style={[styles.box, { backgroundColor: AppColors.errorContainer }]}>
          <Text style={{ color: AppColors.onErrorContainer, fontWeight: '700' }}>
            This rescue report was cancelled.
          </Text>
        </View>
      ) : (
        <View style={styles.timeline}>
          {TIMELINE_STEPS.map((st, idx) => {
            const done = stepIdx >= idx;
            return (
              <View key={st} style={styles.tlRow}>
                <View
                  style={[
                    styles.tlDot,
                    done && { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
                  ]}
                >
                  {done ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                </View>
                <Text style={[styles.tlLabel, done && { fontWeight: '700', color: AppColors.onSurface }]}>
                  {RESCUE_STATUS_LABELS[st]}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {rc.reporterPhone && !isCitizenOwner ? (
        <TouchableOpacity
          style={styles.contactRow}
          onPress={() => LocationService.callPhone(rc.reporterPhone!)}
        >
          <Ionicons name="call" size={18} color={AppColors.primary} />
          <Text style={{ fontWeight: '600', color: AppColors.onSurface }}>
            Call Reporter ({rc.reporterName ?? 'Citizen'})
          </Text>
        </TouchableOpacity>
      ) : null}

      {rc.rescuerPhone && !isAssignedRescuer ? (
        <TouchableOpacity
          style={styles.contactRow}
          onPress={() => LocationService.callPhone(rc.rescuerPhone!)}
        >
          <Ionicons name="call" size={18} color={AppColors.primary} />
          <Text style={{ fontWeight: '600', color: AppColors.onSurface }}>
            Call Rescuer ({rc.rescuerName ?? 'Volunteer'})
          </Text>
        </TouchableOpacity>
      ) : null}

      {working ? (
        <ActivityIndicator size="large" color={AppColors.primary} style={{ marginVertical: 16 }} />
      ) : (
        <View style={styles.actionsWrap}>
          {isRescuer && isOpenForRescuer(rc.status) && !rc.rescuerId ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                if (!currentUser) return;
                setWorking(true);
                const res = await assignRescuer({
                  caseId: rc.id,
                  rescuerId: currentUser.id,
                  autoAccept: true,
                  reporterId: rc.reporterId,
                });
                setWorking(false);
                if (res.isFailure) Alert.alert('Error', res.error ?? 'Failed.');
              }}
            >
              <Text style={styles.primaryBtnText}>Accept Rescue Mission</Text>
            </TouchableOpacity>
          ) : null}

          {isAssignedRescuer ? (
            <>
              {rc.status === 'assigned' ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={() => changeStatus('accepted')}>
                  <Text style={styles.primaryBtnText}>Confirm Acceptance</Text>
                </TouchableOpacity>
              ) : null}
              {rc.status === 'accepted' ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={() => changeStatus('inProgress')}>
                  <Text style={styles.primaryBtnText}>Mark In Progress (En Route)</Text>
                </TouchableOpacity>
              ) : null}
              {rc.status === 'inProgress' ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={() => changeStatus('rescued')}>
                  <Text style={styles.primaryBtnText}>Mark as Rescued</Text>
                </TouchableOpacity>
              ) : null}
              {rc.status === 'rescued' ? (
                <>
                  <TouchableOpacity style={styles.outlineBtn} onPress={openVetReferral}>
                    <Text style={styles.outlineBtnText}>Refer to Veterinarian</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.outlineBtn} onPress={openShelterHandoff}>
                    <Text style={styles.outlineBtnText}>Hand Off to Shelter</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.primaryBtn} onPress={() => changeStatus('completed')}>
                    <Text style={styles.primaryBtnText}>Complete Rescue Operation</Text>
                  </TouchableOpacity>
                </>
              ) : null}
              <TouchableOpacity style={styles.outlineBtn} onPress={() => setNotesModal(true)}>
                <Text style={styles.outlineBtnText}>Upload Proof Photo & Notes</Text>
              </TouchableOpacity>
              {rc.status === 'assigned' || rc.status === 'accepted' ? (
                <TouchableOpacity
                  style={styles.dangerBtn}
                  onPress={() => {
                    Alert.alert('Reject Case', 'Return this case to the open queue?', [
                      { text: 'Back', style: 'cancel' },
                      {
                        text: 'Reject',
                        style: 'destructive',
                        onPress: () => rejectRescueCase(rc.id, 'Rescuer unavailable'),
                      },
                    ]);
                  }}
                >
                  <Text style={styles.dangerBtnText}>Reject Assignment</Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : null}

          {(isVet || isAdmin) && (rc.status === 'rescued' || rc.status === 'medical') ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('MedicalExam', { rescueCase: rc })}
            >
              <Text style={styles.primaryBtnText}>Open Medical Examination</Text>
            </TouchableOpacity>
          ) : null}

          {isAdmin && rc.status === 'reported' ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={() => changeStatus('verified')}>
              <Text style={styles.primaryBtnText}>Verify Report</Text>
            </TouchableOpacity>
          ) : null}

          {isCitizenOwner && canCitizenCancel(rc.status) ? (
            <TouchableOpacity
              style={styles.dangerBtn}
              onPress={() => {
                Alert.alert('Cancel Report', 'Are you sure you want to cancel this report?', [
                  { text: 'Keep', style: 'cancel' },
                  {
                    text: 'Cancel Report',
                    style: 'destructive',
                    onPress: () => changeStatus('cancelled'),
                  },
                ]);
              }}
            >
              <Text style={styles.dangerBtnText}>Cancel Report</Text>
            </TouchableOpacity>
          ) : null}

          {isCitizenOwner && rc.status === 'completed' ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setFeedbackModal(true)}>
              <Text style={styles.primaryBtnText}>Leave Feedback</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* Proof Photo & Notes Modal */}
      <Modal visible={notesModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Rescue Notes & Proof Photo</Text>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={async () => {
                const perm = await ImagePicker.requestCameraPermissionsAsync();
                if (!perm.granted) return;
                const picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
                if (!picked.canceled && picked.assets[0]) {
                  setProofUri(picked.assets[0].uri);
                  setProofName(picked.assets[0].fileName ?? 'proof.jpg');
                }
              }}
            >
              <Text style={styles.outlineBtnText}>
                {proofUri ? `Attached: ${proofName}` : 'Capture Proof Photo'}
              </Text>
            </TouchableOpacity>
            <TextInput
              style={[styles.input, { height: 90, textAlignVertical: 'top', marginTop: 12 }]}
              value={notesText}
              onChangeText={setNotesText}
              multiline
              placeholder="Rescue notes..."
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setNotesModal(false)} style={{ padding: 10 }}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveProof}>
                <Text style={styles.primaryBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Feedback Modal */}
      <Modal visible={feedbackModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Rate the Rescue</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)}>
                  <Ionicons
                    name={star <= rating ? 'star' : 'star-outline'}
                    size={30}
                    color={AppColors.secondaryContainer}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              value={comment}
              onChangeText={setComment}
              multiline
              placeholder="Your feedback (Optional)"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setFeedbackModal(false)} style={{ padding: 10 }}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  if (!currentUser) return;
                  const res = await DatabaseService.submitFeedback({
                    caseId: rc.id,
                    userId: currentUser.id,
                    rescuerId: rc.rescuerId,
                    rating,
                    comment: comment.trim(),
                  });
                  setFeedbackModal(false);
                  if (res.isSuccess) Alert.alert('Thank You', 'Feedback submitted!');
                  else Alert.alert('Error', res.error ?? 'Failed.');
                }}
              >
                <Text style={styles.primaryBtnText}>Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Refer to Veterinarian Modal */}
      <Modal visible={vetModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Refer to Veterinarian</Text>
            {vets.map((v) => (
              <TouchableOpacity
                key={v.id}
                style={styles.contactRow}
                onPress={async () => {
                  setVetModal(false);
                  setWorking(true);
                  const res = await updateCaseStatus({
                    caseId: rc.id,
                    newStatus: 'medical',
                    vetId: v.id,
                    notifyUserId: v.id,
                    notifyMessage: `Case ${rc.displayCode} (${rc.animal.species}) referred for medical care.`,
                  });
                  setWorking(false);
                  if (res.isFailure) Alert.alert('Error', res.error ?? 'Failed to refer.');
                  else Alert.alert('Referred', `Referred to Dr. ${v.name}.`);
                }}
              >
                <Ionicons name="medkit-outline" size={18} color={AppColors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: AppColors.onSurface }}>{v.name}</Text>
                  <Text style={{ fontSize: 12, color: AppColors.onSurfaceVariant }}>
                    {v.city} {v.specialization ? `• ${v.specialization}` : ''}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setVetModal(false)} style={{ alignSelf: 'flex-end', padding: 10 }}>
              <Text>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Hand Off to Shelter Modal */}
      <Modal visible={shelterModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Hand Off to Shelter</Text>
            {shelters.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={styles.contactRow}
                onPress={async () => {
                  setShelterModal(false);
                  setWorking(true);
                  const res = await DatabaseService.handOffCaseToShelter({
                    caseId: rc.id,
                    animalId: rc.animal.id,
                    shelterUserId: s.ownerId,
                  });
                  setWorking(false);
                  if (res.isFailure) Alert.alert('Error', res.error ?? 'Handoff failed.');
                  else Alert.alert('Handed Off', `Animal assigned to ${s.name}.`);
                }}
              >
                <Ionicons name="home-outline" size={18} color={AppColors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: AppColors.onSurface }}>{s.name}</Text>
                  <Text style={{ fontSize: 12, color: AppColors.onSurfaceVariant }}>
                    {s.city} • {s.currentOccupancy}/{s.totalCapacity} occupied
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setShelterModal(false)} style={{ alignSelf: 'flex-end', padding: 10 }}>
              <Text>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 },
  chatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: AppColors.surfaceContainerLow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  chatChipText: { fontSize: 12, fontWeight: '700', color: AppColors.primary },
  title: { fontSize: 22, fontWeight: '700', color: AppColors.onSurface },
  sub: { fontSize: 12.5, color: AppColors.onSurfaceVariant, marginTop: 4, marginBottom: 14 },
  box: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: AppColors.onSurface, marginTop: 12, marginBottom: 8 },
  mediaImg: { width: 110, height: 110, borderRadius: Radius.md, marginRight: 10 },
  videoTile: {
    width: 110,
    height: 110,
    borderRadius: Radius.md,
    backgroundColor: AppColors.inverseSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  mapWrap: { height: 180, borderRadius: Radius.lg, overflow: 'hidden', marginBottom: 10 },
  timeline: { gap: 10, marginBottom: 16 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tlDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: AppColors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlLabel: { fontSize: 13.5, color: AppColors.onSurfaceVariant },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AppColors.surfaceContainerLow,
    padding: 12,
    borderRadius: Radius.md,
    marginBottom: 8,
  },
  actionsWrap: { gap: 10, marginTop: 12 },
  primaryBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },
  outlineBtn: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  outlineBtnText: { color: AppColors.primary, fontWeight: '700' },
  dangerBtn: {
    borderWidth: 1,
    borderColor: AppColors.error,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerBtnText: { color: AppColors.error, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalBox: { backgroundColor: AppColors.surfaceContainerLowest, borderRadius: Radius.xl, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: AppColors.onSurface, marginBottom: 12 },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    padding: 12,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
});

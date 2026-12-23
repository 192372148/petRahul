import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AppConstants } from '../constants/appConstants';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { MedicalRecordModel, ShelterModel, VaccinationModel } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';
import { StorageService } from '../services/storageService';

type Props = NativeStackScreenProps<RootStackParamList, 'MedicalExam'>;

export const MedicalExamScreen: React.FC<Props> = ({ route }) => {
  const { rescueCase: rc } = route.params;
  const { currentUser, updateCaseStatus } = useAppState();

  const [examNotes, setExamNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [prescription, setPrescription] = useState('');
  const [temp, setTemp] = useState('');
  const [weight, setWeight] = useState('');
  const [healthStatus, setHealthStatus] = useState<string>('under_treatment');
  const [docPaths, setDocPaths] = useState<string[]>([]);

  const [history, setHistory] = useState<MedicalRecordModel[]>([]);
  const [vaccinations, setVaccinations] = useState<VaccinationModel[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [vacModal, setVacModal] = useState(false);
  const [vacName, setVacName] = useState('');
  const [vacBatch, setVacBatch] = useState('');
  const [shelterModal, setShelterModal] = useState(false);
  const [shelters, setShelters] = useState<ShelterModel[]>([]);

  const loadHistory = useCallback(async () => {
    const [recRes, vacRes] = await Promise.all([
      DatabaseService.fetchMedicalRecords({ animalId: rc.animal.id }),
      DatabaseService.fetchVaccinations(rc.animal.id),
    ]);
    setHistory(recRes.data ?? []);
    setVaccinations(vacRes.data ?? []);
  }, [rc.animal.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleUploadDoc = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const file = picked.assets[0];

    setUploading(true);
    const res = await StorageService.uploadMedicalDocument({
      uri: file.uri,
      fileName: file.name ?? 'document.pdf',
      animalId: rc.animal.id,
    });
    setUploading(false);

    if (res.isFailure || !res.data) {
      Alert.alert('Upload Failed', res.error ?? 'Could not upload document.');
      return;
    }
    setDocPaths((prev) => [...prev, res.data!]);
    Alert.alert('Uploaded', 'Document stored securely in private medical storage.');
  };

  const handleSave = async (markCompleted: boolean) => {
    if (!currentUser || !examNotes.trim() || !diagnosis.trim() || !treatment.trim()) {
      Alert.alert('Validation', 'Examination notes, diagnosis, and treatment are required.');
      return;
    }
    setSaving(true);
    const recRes = await DatabaseService.addMedicalRecord({
      animalId: rc.animal.id,
      caseId: rc.id,
      vetId: currentUser.id,
      examinationNotes: examNotes.trim(),
      diagnosis: diagnosis.trim(),
      treatment: treatment.trim(),
      prescription: prescription.trim(),
      healthStatus,
      documentPaths: docPaths,
      temperatureC: temp ? Number(temp) : null,
      weightKg: weight ? Number(weight) : null,
    });

    if (recRes.isFailure) {
      setSaving(false);
      Alert.alert('Error', recRes.error ?? 'Could not save medical record.');
      return;
    }

    await DatabaseService.updateAnimalHealthStatus({
      animalId: rc.animal.id,
      healthStatus,
      lifecycleStatus: markCompleted ? 'Recovering' : 'Medical Treatment',
    });

    await updateCaseStatus({
      caseId: rc.id,
      newStatus: markCompleted ? 'completed' : 'medical',
      vetId: currentUser.id,
      notifyUserId: rc.reporterId,
      notifyMessage: markCompleted
          ? `Treatment completed for ${rc.displayCode}.`
          : `Animal in ${rc.displayCode} admitted for veterinary care.`,
    });

    setSaving(false);
    setExamNotes('');
    setDiagnosis('');
    setTreatment('');
    setPrescription('');
    setTemp('');
    setWeight('');
    setDocPaths([]);
    Alert.alert('Saved', 'Medical record saved!');
    loadHistory();
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.headerBox}>
        <Text style={styles.title}>{rc.animal.species} — {rc.animal.condition}</Text>
        <Text style={styles.sub}>{rc.displayCode} • {rc.locationAddress}</Text>
      </View>

      <Text style={styles.sectionTitle}>New Examination Entry</Text>
      <TextInput
        style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
        value={examNotes}
        onChangeText={setExamNotes}
        multiline
        placeholder="Examination Details"
      />
      <TextInput style={styles.input} value={diagnosis} onChangeText={setDiagnosis} placeholder="Diagnosis" />
      <TextInput
        style={[styles.input, { height: 68, textAlignVertical: 'top' }]}
        value={treatment}
        onChangeText={setTreatment}
        multiline
        placeholder="Treatment Plan"
      />
      <TextInput style={styles.input} value={prescription} onChangeText={setPrescription} placeholder="Prescription (Optional)" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput style={[styles.input, { flex: 1 }]} value={temp} onChangeText={setTemp} keyboardType="numeric" placeholder="Temp (°C)" />
        <TextInput style={[styles.input, { flex: 1 }]} value={weight} onChangeText={setWeight} keyboardType="numeric" placeholder="Weight (kg)" />
      </View>

      <Text style={styles.label}>Updated Health Status</Text>
      <View style={styles.chipWrap}>
        {AppConstants.animalHealthStatuses.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.chip, healthStatus === s && styles.chipActive]}
            onPress={() => setHealthStatus(s)}
          >
            <Text style={[styles.chipText, healthStatus === s && { color: '#FFFFFF' }]}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <TouchableOpacity style={styles.outlineBtn} disabled={uploading} onPress={handleUploadDoc}>
          <Ionicons name="document-attach-outline" size={16} color={AppColors.primary} />
          <Text style={styles.outlineBtnText}>{uploading ? 'Uploading...' : `Attach Doc (${docPaths.length})`}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.outlineBtn} onPress={() => setVacModal(true)}>
          <Ionicons name="medical-outline" size={16} color={AppColors.primary} />
          <Text style={styles.outlineBtnText}>Add Vaccine</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <TouchableOpacity style={styles.primaryBtn} disabled={saving} onPress={() => handleSave(false)}>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Save Record</Text>}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: AppColors.primaryContainer }]}
          disabled={saving}
          onPress={() => handleSave(true)}
        >
          <Text style={styles.primaryBtnText}>Complete Treatment</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.outlineBtn, { marginTop: 10 }]}
        onPress={async () => {
          const res = await DatabaseService.fetchShelters();
          if (res.isFailure || !res.data || res.data.length === 0) {
            Alert.alert('No Shelters', res.error ?? 'No registered shelters found.');
            return;
          }
          setShelters(res.data);
          setShelterModal(true);
        }}
      >
        <Ionicons name="home-outline" size={16} color={AppColors.primary} />
        <Text style={styles.outlineBtnText}>Hand Off Animal to Shelter</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Vaccinations ({vaccinations.length})</Text>
      {vaccinations.map((v) => (
        <View key={v.id} style={styles.histCard}>
          <Text style={{ fontWeight: '700' }}>{v.vaccineName}</Text>
          <Text style={styles.sub}>{new Date(v.dateAdministered).toLocaleDateString()}</Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Medical History ({history.length})</Text>
      {history.map((h) => (
        <View key={h.id} style={styles.histCard}>
          <Text style={{ fontWeight: '700' }}>{h.diagnosis}</Text>
          <Text style={styles.sub}>
            {new Date(h.createdAt).toLocaleDateString()} • {h.healthStatus.toUpperCase()}
          </Text>
          <Text style={{ marginTop: 4 }}>Exam: {h.examinationNotes}</Text>
          <Text>Treatment: {h.treatment}</Text>
          {h.documentPaths.map((p, idx) => (
            <TouchableOpacity
              key={p}
              onPress={async () => {
                const res = await StorageService.createMedicalDocSignedUrl(p);
                if (res.isSuccess && res.data) Linking.openURL(res.data);
                else Alert.alert('Error', res.error ?? 'Cannot open document.');
              }}
            >
              <Text style={{ color: AppColors.primary, fontWeight: '600', marginTop: 4 }}>
                View Medical Document #{idx + 1}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}

      <Modal visible={vacModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.sectionTitle}>Record Vaccination</Text>
            <TextInput style={styles.input} value={vacName} onChangeText={setVacName} placeholder="Vaccine Name (e.g., Rabies)" />
            <TextInput style={styles.input} value={vacBatch} onChangeText={setVacBatch} placeholder="Batch Number (Optional)" />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
              <TouchableOpacity onPress={() => setVacModal(false)} style={{ padding: 10 }}>
                <Text>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 0, paddingHorizontal: 18 }]}
                onPress={async () => {
                  if (!vacName.trim()) return;
                  const res = await DatabaseService.addVaccination({
                    animalId: rc.animal.id,
                    administeredBy: currentUser?.id,
                    vaccineName: vacName.trim(),
                    batchNumber: vacBatch.trim(),
                  });
                  setVacModal(false);
                  setVacName('');
                  setVacBatch('');
                  if (res.isSuccess) loadHistory();
                  else Alert.alert('Error', res.error ?? 'Failed.');
                }}
              >
                <Text style={styles.primaryBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={shelterModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.sectionTitle}>Hand Off to Shelter</Text>
            {shelters.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={styles.histCard}
                onPress={async () => {
                  setShelterModal(false);
                  const res = await DatabaseService.handOffCaseToShelter({
                    caseId: rc.id,
                    animalId: rc.animal.id,
                    shelterUserId: s.ownerId,
                  });
                  if (res.isFailure) Alert.alert('Error', res.error ?? 'Handoff failed.');
                  else Alert.alert('Handed Off', `Animal transferred to ${s.name}.`);
                }}
              >
                <Text style={{ fontWeight: '700' }}>{s.name}</Text>
                <Text style={styles.sub}>{s.city} • {s.currentOccupancy}/{s.totalCapacity} occupied</Text>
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
  headerBox: {
    backgroundColor: AppColors.surfaceContainerLow,
    borderRadius: Radius.lg,
    padding: 16,
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: '700', color: AppColors.onSurface },
  sub: { fontSize: 12.5, color: AppColors.onSurfaceVariant, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: AppColors.onSurface, marginTop: 16, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    backgroundColor: AppColors.surfaceContainerLowest,
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 11, fontWeight: '700', color: AppColors.onSurface },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderWidth: 1,
    borderColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { color: AppColors.primary, fontWeight: '600', fontSize: 12.5 },
  primaryBtn: {
    flex: 1,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  histCard: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 12,
    marginBottom: 8,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalBox: { backgroundColor: AppColors.surfaceContainerLowest, borderRadius: Radius.xl, padding: 20 },
});

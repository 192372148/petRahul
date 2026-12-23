import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { AppConstants } from '../constants/appConstants';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { EmergencyLevel } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { LocationResult, LocationService } from '../services/locationService';
import { StorageService } from '../services/storageService';
import { generateUuid } from '../utils/validators';

interface MediaItem {
  uri: string;
  name: string;
  isVideo: boolean;
}

type Props = NativeStackScreenProps<RootStackParamList, 'ReportWizard'>;

export const ReportWizardScreen: React.FC<Props> = ({ navigation }) => {
  const { currentUser, addRescueCase } = useAppState();
  const [step, setStep] = useState(0);
  const [animalType, setAnimalType] = useState<string>('Dog');
  const [condition, setCondition] = useState<string>('Injured');
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [location, setLocation] = useState<LocationResult | null>(null);
  const [emergencyLevel, setEmergencyLevel] = useState<EmergencyLevel>('medium');
  const [description, setDescription] = useState('');

  const [showMap, setShowMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  const capturePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Camera permission is needed to take a photo.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setMedia((prev) => [...prev, { uri: a.uri, name: a.fileName ?? 'photo.jpg', isVideo: false }]);
    }
  };

  const pickGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Gallery permission is needed to select photos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (!res.canceled && res.assets.length > 0) {
      setMedia((prev) => [
        ...prev,
        ...res.assets.map((a) => ({
          uri: a.uri,
          name: a.fileName ?? 'gallery.jpg',
          isVideo: false,
        })),
      ]);
    }
  };

  const recordVideo = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Camera permission is needed to record video.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: 30,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setMedia((prev) => [...prev, { uri: a.uri, name: a.fileName ?? 'video.mp4', isVideo: true }]);
    }
  };

  const acquireGps = async () => {
    setLocating(true);
    const res = await LocationService.getCurrentLocation();
    setLocating(false);
    if (res.isFailure || !res.data) {
      Alert.alert('Location Error', res.error ?? 'Could not acquire GPS.');
      return;
    }
    setLocation(res.data);
  };

  const submitReport = async () => {
    if (!currentUser) {
      Alert.alert('Auth Required', 'Please sign in to submit a report.');
      return;
    }
    if (!location) {
      Alert.alert('Location Required', 'Please select a GPS or map location.');
      return;
    }

    setSubmitting(true);
    setProgress(0);

    const animalId = generateUuid();
    const caseId = generateUuid();
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const reportCode = `AR-${datePart}-${caseId.replace(/-/g, '').slice(0, 5).toUpperCase()}`;
    const uploadedUrls: string[] = [];

    for (let i = 0; i < media.length; i++) {
      const m = media[i];
      const up = await StorageService.uploadRescueMedia({
        uri: m.uri,
        fileName: m.name,
        folder: `reports/${caseId}`,
        isVideo: m.isVideo,
      });
      if (up.isFailure || !up.data) {
        setSubmitting(false);
        Alert.alert('Upload Failed', up.error ?? `Failed to upload ${m.name}`);
        return;
      }
      uploadedUrls.push(up.data);
      setProgress(Math.round(((i + 1) / media.length) * 100));
    }

    const res = await addRescueCase({
      id: caseId,
      reportCode,
      displayCode: reportCode,
      animal: {
        id: animalId,
        name: 'Unknown',
        species: animalType,
        condition,
        status: 'Reported',
        healthStatus: 'needs_checkup',
        photos: uploadedUrls.filter((u) => !u.toLowerCase().endsWith('.mp4') && !u.toLowerCase().endsWith('.mov')),
        isVaccinated: false,
        isAvailableForAdoption: false,
        microchipped: false,
        neutered: false,
      },
      emergencyLevel,
      locationAddress: location.address,
      latitude: location.latitude,
      longitude: location.longitude,
      reporterId: currentUser.id,
      status: 'reported',
      reportedAt: new Date().toISOString(),
      description: description.trim(),
      mediaUrls: uploadedUrls,
      rescueProofUrls: [],
    });

    setSubmitting(false);
    if (res.isFailure) {
      Alert.alert('Submission Failed', res.error ?? 'Could not submit report.');
      return;
    }

    Alert.alert('Report Submitted', `Report ${reportCode} submitted! Rescuers are being notified.`, [
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={styles.progressRow}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.progressBar,
              { backgroundColor: i <= step ? AppColors.primary : AppColors.surfaceVariant },
            ]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          {step === 0 ? (
            <>
              <Text style={styles.stepTitle}>What animal needs help?</Text>
              <View style={styles.chipWrap}>
                {AppConstants.animalCategories.map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[styles.chip, animalType === item && styles.chipActive]}
                    onPress={() => setAnimalType(item)}
                  >
                    <Text style={[styles.chipText, animalType === item && { color: '#FFFFFF' }]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.stepTitle, { marginTop: 22 }]}>What is their condition?</Text>
              <View style={styles.chipWrap}>
                {AppConstants.animalConditions.map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[styles.chip, condition === item && styles.chipActive]}
                    onPress={() => setCondition(item)}
                  >
                    <Text style={[styles.chipText, condition === item && { color: '#FFFFFF' }]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : step === 1 ? (
            <>
              <Text style={styles.stepTitle}>Attach Photos or Video</Text>
              <Text style={styles.stepSub}>
                Real photos help rescuers prepare first-aid gear.
              </Text>
              <View style={styles.mediaBtns}>
                <TouchableOpacity style={styles.primaryBtn} onPress={capturePhoto}>
                  <Ionicons name="camera" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Camera Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.outlineBtn} onPress={pickGallery}>
                  <Ionicons name="images-outline" size={18} color={AppColors.primary} />
                  <Text style={styles.outlineBtnText}>Gallery (Multiple)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.outlineBtn} onPress={recordVideo}>
                  <Ionicons name="videocam-outline" size={18} color={AppColors.primary} />
                  <Text style={styles.outlineBtnText}>Record Video</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.mediaGrid}>
                {media.map((m, idx) => (
                  <View key={`${m.uri}-${idx}`} style={styles.mediaThumb}>
                    {m.isVideo ? (
                      <Ionicons name="videocam" size={28} color="#FFFFFF" />
                    ) : (
                      <Image source={{ uri: m.uri }} style={{ width: '100%', height: '100%' }} />
                    )}
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Ionicons name="close" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </>
          ) : step === 2 ? (
            <>
              <Text style={styles.stepTitle}>Pinpoint Exact Location</Text>
              <Text style={styles.stepSub}>Use real device GPS or tap on the map.</Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                disabled={locating}
                onPress={acquireGps}
              >
                {locating ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Ionicons name="locate" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.primaryBtnText}>
                  {locating ? 'Acquiring GPS...' : 'Use Current GPS Location'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineBtn, { marginTop: 10 }]}
                onPress={() => setShowMap(true)}
              >
                <Ionicons name="map-outline" size={18} color={AppColors.primary} />
                <Text style={styles.outlineBtnText}>Select Location on Map</Text>
              </TouchableOpacity>
              {location ? (
                <View style={styles.locConfirmBox}>
                  <Text style={styles.locConfirmTitle}>Location Locked</Text>
                  <Text style={{ fontSize: 13.5 }}>{location.address}</Text>
                  <Text style={{ fontSize: 11.5, color: AppColors.onSurfaceVariant, marginTop: 4 }}>
                    Lat: {location.latitude.toFixed(5)}, Lng: {location.longitude.toFixed(5)}
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.stepTitle}>Emergency Level & Details</Text>
              <View style={styles.chipWrap}>
                {(['low', 'medium', 'high', 'critical'] as EmergencyLevel[]).map((lvl) => {
                  const active = emergencyLevel === lvl;
                  const bg =
                    lvl === 'critical'
                      ? AppColors.error
                      : lvl === 'high'
                        ? AppColors.secondaryContainer
                        : lvl === 'medium'
                          ? AppColors.warning
                          : AppColors.primary;
                  return (
                    <TouchableOpacity
                      key={lvl}
                      style={[
                        styles.chip,
                        active && { backgroundColor: bg, borderColor: bg },
                      ]}
                      onPress={() => setEmergencyLevel(lvl)}
                    >
                      <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>
                        {lvl.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                style={styles.textArea}
                value={description}
                onChangeText={setDescription}
                multiline
                placeholder="Describe injuries, landmarks, and behavior..."
              />
              <View style={styles.summaryBox}>
                <Text style={{ fontWeight: '700', marginBottom: 4 }}>Summary</Text>
                <Text>Animal: {animalType} ({condition})</Text>
                <Text>Emergency: {emergencyLevel.toUpperCase()}</Text>
                <Text>Media: {media.length} file(s)</Text>
                <Text>Location: {location?.address ?? 'Not set'}</Text>
              </View>
              {submitting && media.length > 0 ? (
                <Text style={{ marginTop: 10, color: AppColors.primary, fontWeight: '600' }}>
                  Uploading media... {progress}%
                </Text>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 ? (
          <TouchableOpacity onPress={() => setStep(step - 1)} disabled={submitting}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: AppColors.primary }}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity
          style={styles.nextBtn}
          disabled={submitting}
          onPress={() => {
            if (step === 2 && !location) {
              Alert.alert('Location Required', 'Please select a GPS or map location first.');
              return;
            }
            if (step < 3) setStep(step + 1);
            else submitReport();
          }}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.nextBtnText}>{step < 3 ? 'Next' : 'Submit Report'}</Text>
          )}
        </TouchableOpacity>
      </View>

      <LocationPickerModal
        visible={showMap}
        initialLat={location?.latitude}
        initialLng={location?.longitude}
        initialAddress={location?.address}
        onClose={() => setShowMap(false)}
        onConfirm={(res) => {
          setLocation(res);
          setShowMap(false);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AppColors.background },
  progressRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingVertical: 12 },
  progressBar: { flex: 1, height: 6, borderRadius: 4 },
  scroll: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
  },
  stepTitle: { fontSize: 18, fontWeight: '700', color: AppColors.onSurface, marginBottom: 10 },
  stepSub: { fontSize: 13, color: AppColors.onSurfaceVariant, marginBottom: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    backgroundColor: AppColors.surface,
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface },
  mediaBtns: { gap: 10 },
  primaryBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700' },
  outlineBtn: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { color: AppColors.primary, fontWeight: '600' },
  mediaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  mediaThumb: {
    width: 84,
    height: 84,
    borderRadius: Radius.md,
    backgroundColor: AppColors.inverseSurface,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locConfirmBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(0,69,13,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,69,13,0.3)',
  },
  locConfirmTitle: { fontWeight: '700', color: AppColors.primary, marginBottom: 4 },
  textArea: {
    marginTop: 16,
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    padding: 12,
    height: 100,
    textAlignVertical: 'top',
  },
  summaryBox: {
    marginTop: 14,
    padding: 14,
    backgroundColor: AppColors.surfaceContainerLow,
    borderRadius: Radius.md,
    gap: 3,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderTopWidth: 1,
    borderTopColor: AppColors.outlineVariant,
  },
  nextBtn: {
    backgroundColor: AppColors.primary,
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: Radius.md,
  },
  nextBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

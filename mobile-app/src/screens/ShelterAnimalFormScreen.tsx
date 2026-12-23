import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AppConstants } from '../constants/appConstants';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';
import { StorageService } from '../services/storageService';
import { generateUuid } from '../utils/validators';

type Props = NativeStackScreenProps<RootStackParamList, 'ShelterAnimalForm'>;

export const ShelterAnimalFormScreen: React.FC<Props> = ({ route, navigation }) => {
  const { currentUser } = useAppState();
  const existing = route.params?.existingAnimal;
  const [animalId] = useState(existing?.id ?? generateUuid());
  const [name, setName] = useState(existing?.name ?? '');
  const [species, setSpecies] = useState<string>(existing?.species ?? 'Dog');
  const [breed, setBreed] = useState(existing?.breed ?? '');
  const [age, setAge] = useState(existing?.age ?? '');
  const [gender, setGender] = useState<string>(existing?.gender ?? 'Unknown');
  const [condition, setCondition] = useState(existing?.condition ?? 'Stable');
  const [status, setStatus] = useState<string>(existing?.status ?? 'Recovering');
  const [healthStatus, setHealthStatus] = useState<string>(existing?.healthStatus ?? 'recovering');
  const [desc, setDesc] = useState(existing?.description ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [isAdoptable, setIsAdoptable] = useState(existing?.isAvailableForAdoption ?? false);
  const [isVaccinated, setIsVaccinated] = useState(existing?.isVaccinated ?? false);
  const [neutered, setNeutered] = useState(existing?.neutered ?? false);
  const [microchipped, setMicrochipped] = useState(existing?.microchipped ?? false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const addPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (picked.canceled || !picked.assets[0]) return;
    const a = picked.assets[0];
    setUploading(true);
    const res = await StorageService.uploadAnimalPhoto({
      uri: a.uri,
      fileName: a.fileName ?? 'animal.jpg',
      animalId,
    });
    setUploading(false);
    if (res.isFailure || !res.data) {
      Alert.alert('Upload Failed', res.error ?? 'Could not upload photo.');
      return;
    }
    setPhotos((prev) => [...prev, res.data!]);
  };

  const handleSave = async () => {
    if (!currentUser || !condition.trim()) {
      Alert.alert('Validation', 'Condition is required.');
      return;
    }
    setSaving(true);
    const res = await DatabaseService.upsertAnimal({
      id: animalId,
      name: name.trim() || 'Unknown',
      species,
      condition: condition.trim(),
      breed: breed.trim(),
      age: age.trim(),
      gender,
      photos,
      description: desc.trim(),
      status,
      healthStatus,
      shelterId: existing?.shelterId ?? currentUser.id,
      isVaccinated,
      isAvailableForAdoption: isAdoptable,
      microchipped,
      neutered,
      intakeDate: existing?.intakeDate ?? new Date().toISOString(),
    });
    setSaving(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not save animal.');
    } else {
      Alert.alert('Saved', 'Animal saved successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <TouchableOpacity style={styles.addPhotoTile} onPress={addPhoto} disabled={uploading}>
          {uploading ? (
            <ActivityIndicator color={AppColors.primary} />
          ) : (
            <>
              <Ionicons name="camera-outline" size={24} color={AppColors.primary} />
              <Text style={{ fontSize: 11, color: AppColors.primary }}>Add Photo</Text>
            </>
          )}
        </TouchableOpacity>
        {photos.map((url) => (
          <Image key={url} source={{ uri: url }} style={styles.photoTile} />
        ))}
      </ScrollView>

      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Animal Name" />

      <Text style={styles.label}>Species</Text>
      <View style={styles.chipWrap}>
        {AppConstants.animalCategories.map((sp) => (
          <TouchableOpacity
            key={sp}
            style={[styles.chip, species === sp && styles.chipActive]}
            onPress={() => setSpecies(sp)}
          >
            <Text style={[styles.chipText, species === sp && { color: '#FFFFFF' }]}>{sp}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <TextInput style={[styles.input, { flex: 1 }]} value={breed} onChangeText={setBreed} placeholder="Breed (Optional)" />
        <TextInput style={[styles.input, { flex: 1 }]} value={age} onChangeText={setAge} placeholder="Age (e.g. 2 yrs)" />
      </View>

      <Text style={styles.label}>Gender</Text>
      <View style={styles.chipWrap}>
        {AppConstants.shelterGenders.map((g) => (
          <TouchableOpacity
            key={g}
            style={[styles.chip, gender === g && styles.chipActive]}
            onPress={() => setGender(g)}
          >
            <Text style={[styles.chipText, gender === g && { color: '#FFFFFF' }]}>{g}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput style={[styles.input, { marginTop: 12 }]} value={condition} onChangeText={setCondition} placeholder="Condition" />

      <Text style={styles.label}>Lifecycle Status</Text>
      <View style={styles.chipWrap}>
        {AppConstants.animalLifecycleStatuses.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.chip, status === s && styles.chipActive]}
            onPress={() => setStatus(s)}
          >
            <Text style={[styles.chipText, status === s && { color: '#FFFFFF' }]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Health Status</Text>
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

      <TextInput
        style={[styles.input, { height: 80, textAlignVertical: 'top', marginTop: 12 }]}
        value={desc}
        onChangeText={setDesc}
        multiline
        placeholder="Temperament & Care Notes"
      />

      <View style={styles.switchRow}>
        <Text>Available for Adoption</Text>
        <Switch value={isAdoptable} onValueChange={setIsAdoptable} />
      </View>
      <View style={styles.switchRow}>
        <Text>Vaccinated</Text>
        <Switch value={isVaccinated} onValueChange={setIsVaccinated} />
      </View>
      <View style={styles.switchRow}>
        <Text>Neutered / Spayed</Text>
        <Switch value={neutered} onValueChange={setNeutered} />
      </View>
      <View style={styles.switchRow}>
        <Text>Microchipped</Text>
        <Switch value={microchipped} onValueChange={setMicrochipped} />
      </View>

      <TouchableOpacity style={styles.saveBtn} disabled={saving} onPress={handleSave}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Save Animal</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  addPhotoTile: {
    width: 92,
    height: 92,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    backgroundColor: AppColors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  photoTile: { width: 92, height: 92, borderRadius: Radius.md, marginRight: 10 },
  label: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    backgroundColor: AppColors.surfaceContainerLowest,
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: AppColors.onSurface },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  saveBtn: {
    marginTop: 16,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

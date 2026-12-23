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
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { USER_ROLE_LABELS } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { StorageService } from '../services/storageService';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { currentUser, updateProfile, logout } = useAppState();
  const [name, setName] = useState(currentUser?.name ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [city, setCity] = useState(currentUser?.city ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [specialization, setSpecialization] = useState(currentUser?.specialization ?? '');
  const [licenseNumber, setLicenseNumber] = useState(currentUser?.licenseNumber ?? '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.profileImage ?? '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!currentUser) return null;

  const handleAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Allow photo library access to upload an avatar.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];

    setUploading(true);
    const res = await StorageService.uploadAvatar({
      uri: asset.uri,
      fileName: asset.fileName ?? 'avatar.jpg',
      userId: currentUser.id,
    });
    setUploading(false);

    if (res.isFailure || !res.data) {
      Alert.alert('Upload Failed', res.error ?? 'Could not upload avatar.');
      return;
    }
    setAvatarUrl(res.data);
    Alert.alert('Uploaded', 'Avatar uploaded. Tap Save Profile to confirm.');
  };

  const handleSave = async () => {
    if (!name.trim() || !phone.trim() || !city.trim()) {
      Alert.alert('Validation', 'Name, phone, and city are required.');
      return;
    }
    setSaving(true);
    const res = await updateProfile({
      ...currentUser,
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      bio: bio.trim(),
      specialization: specialization.trim(),
      licenseNumber: licenseNumber.trim(),
      profileImage: avatarUrl || null,
    });
    setSaving(false);

    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not save profile.');
    } else {
      Alert.alert('Saved', 'Profile updated successfully!');
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.avatarWrap}>
        <TouchableOpacity onPress={handleAvatar} style={styles.avatarCircle}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
          ) : (
            <Ionicons name="person" size={44} color={AppColors.primary} />
          )}
          <View style={styles.camBadge}>
            {uploading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.rolePill}>
          <Ionicons
            name={currentUser.isVerified ? 'checkmark-circle' : 'hourglass-outline'}
            size={15}
            color={currentUser.isVerified ? AppColors.primary : AppColors.secondary}
          />
          <Text style={styles.rolePillText}>
            {USER_ROLE_LABELS[currentUser.role]} • {currentUser.isVerified ? 'Verified' : 'Pending'}
          </Text>
        </View>
      </View>

      <Text style={styles.label}>Full Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />

      <Text style={styles.label}>Email</Text>
      <TextInput style={[styles.input, { opacity: 0.6 }]} value={currentUser.email} editable={false} />

      <Text style={styles.label}>Phone</Text>
      <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

      <Text style={styles.label}>City</Text>
      <TextInput style={styles.input} value={city} onChangeText={setCity} />

      {currentUser.role !== 'citizen' ? (
        <>
          <Text style={styles.label}>Specialization / Organization</Text>
          <TextInput style={styles.input} value={specialization} onChangeText={setSpecialization} />
          <Text style={styles.label}>License / Registration ID</Text>
          <TextInput style={styles.input} value={licenseNumber} onChangeText={setLicenseNumber} />
        </>
      ) : null}

      <Text style={styles.label}>Bio</Text>
      <TextInput style={[styles.input, { height: 84, textAlignVertical: 'top' }]} value={bio} onChangeText={setBio} multiline />

      <TouchableOpacity style={styles.primaryBtn} disabled={saving} onPress={handleSave}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Save Profile</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.outlineBtn} onPress={() => navigation.navigate('ResetPassword')}>
        <Text style={styles.outlineBtnText}>Change Password</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.outlineBtn} onPress={() => navigation.navigate('HelpSupport')}>
        <Text style={styles.outlineBtnText}>Help & Support</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutBtnText}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 20, backgroundColor: AppColors.background },
  avatarWrap: { alignItems: 'center', marginBottom: 16 },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: AppColors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImg: { width: 96, height: 96, borderRadius: 48 },
  camBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolePill: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AppColors.surfaceContainerLow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  rolePillText: { fontSize: 12.5, fontWeight: '600', color: AppColors.onSurface },
  label: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  primaryBtn: {
    marginTop: 22,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  outlineBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  outlineBtnText: { color: AppColors.primary, fontWeight: '600' },
  logoutBtn: {
    marginTop: 10,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: AppColors.error,
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  logoutBtnText: { color: AppColors.error, fontWeight: '700' },
});

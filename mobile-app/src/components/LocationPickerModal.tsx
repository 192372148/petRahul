import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { MapPressEvent, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';
import { LocationResult, LocationService } from '../services/locationService';

interface Props {
  visible: boolean;
  initialLat?: number | null;
  initialLng?: number | null;
  initialAddress?: string | null;
  onClose: () => void;
  onConfirm: (result: LocationResult) => void;
}

export const LocationPickerModal: React.FC<Props> = ({
  visible,
  initialLat,
  initialLng,
  initialAddress,
  onClose,
  onConfirm,
}) => {
  const [coord, setCoord] = useState<{ latitude: number; longitude: number } | null>(
    initialLat != null && initialLng != null
      ? { latitude: initialLat, longitude: initialLng }
      : null,
  );
  const [address, setAddress] = useState(initialAddress ?? '');
  const [locating, setLocating] = useState(false);

  const fetchGps = async () => {
    setLocating(true);
    const res = await LocationService.getCurrentLocation();
    setLocating(false);
    if (res.isFailure || !res.data) {
      Alert.alert('Location Error', res.error ?? 'Could not acquire GPS location.');
      return;
    }
    setCoord({ latitude: res.data.latitude, longitude: res.data.longitude });
    setAddress(res.data.address);
  };

  useEffect(() => {
    if (visible && !coord) {
      fetchGps();
    }
  }, [visible]);

  const handleMapPress = async (e: MapPressEvent) => {
    const next = e.nativeEvent.coordinate;
    setCoord(next);
    const resolved = await LocationService.reverseGeocode(next.latitude, next.longitude);
    setAddress(resolved);
  };

  const region = coord
    ? {
        latitude: coord.latitude,
        longitude: coord.longitude,
        latitudeDelta: 0.015,
        longitudeDelta: 0.015,
      }
    : {
        latitude: 20.5937,
        longitude: 78.9629,
        latitudeDelta: 15,
        longitudeDelta: 15,
      };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Select Exact Location</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={AppColors.onSurface} />
          </TouchableOpacity>
        </View>

        <View style={styles.mapWrap}>
          <MapView style={styles.map} region={region} onPress={handleMapPress}>
            {coord ? <Marker coordinate={coord} pinColor={AppColors.error} /> : null}
          </MapView>

          <TouchableOpacity
            style={styles.gpsFab}
            onPress={fetchGps}
            disabled={locating}
          >
            {locating ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="locate" size={18} color="#FFFFFF" />
            )}
            <Text style={styles.gpsFabText}>
              {locating ? 'Locating...' : 'Use My GPS'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <TextInput
            style={styles.input}
            value={address}
            onChangeText={setAddress}
            placeholder="Location address or landmark"
          />
          {coord ? (
            <Text style={styles.coordsText}>
              {coord.latitude.toFixed(5)}, {coord.longitude.toFixed(5)}
            </Text>
          ) : null}
          <TouchableOpacity
            style={[styles.confirmBtn, !coord && { opacity: 0.5 }]}
            disabled={!coord}
            onPress={() => {
              if (!coord) return;
              onConfirm({
                latitude: coord.latitude,
                longitude: coord.longitude,
                address:
                  address.trim() ||
                  `${coord.latitude.toFixed(5)}, ${coord.longitude.toFixed(5)}`,
              });
            }}
          >
            <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            <Text style={styles.confirmText}>Confirm Location</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 48,
    backgroundColor: AppColors.surface,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: AppColors.onSurface },
  mapWrap: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  gpsFab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.full,
  },
  gpsFabText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  footer: {
    padding: 16,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderTopWidth: 1,
    borderTopColor: AppColors.outlineVariant,
  },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  coordsText: {
    fontSize: 11.5,
    color: AppColors.onSurfaceVariant,
    marginTop: 6,
  },
  confirmBtn: {
    marginTop: 12,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

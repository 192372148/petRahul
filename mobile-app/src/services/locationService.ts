import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import { AppResult, fail, ok } from '../types/result';

export interface LocationResult {
  latitude: number;
  longitude: number;
  address: string;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export const LocationService = {
  async getCurrentLocation(): Promise<AppResult<LocationResult>> {
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        return fail('Location services are turned off. Please enable GPS in device settings.');
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return fail(
          'Location permission was denied. Please allow access or pick a spot on the map.',
        );
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const address = await LocationService.reverseGeocode(
        pos.coords.latitude,
        pos.coords.longitude,
      );

      return ok({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        address,
      });
    } catch (e) {
      return fail(`Unable to acquire GPS location: ${String(e)}`);
    }
  },

  async reverseGeocode(latitude: number, longitude: number): Promise<string> {
    try {
      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (places.length > 0) {
        const p = places[0];
        const parts = [p.street, p.district, p.city, p.region]
          .map((s) => s?.trim())
          .filter((s): s is string => Boolean(s));
        if (parts.length > 0) {
          return Array.from(new Set(parts)).join(', ');
        }
      }
    } catch {
      // Fallback to coordinates if geocoding unavailable
    }
    return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  },

  /** Haversine distance in kilometers */
  distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  formatDistance(km?: number | null): string {
    if (km == null) return 'Distance N/A';
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(1)} km`;
  },

  async openExternalNavigation(lat: number, lng: number, label = 'Rescue Location'): Promise<AppResult<void>> {
    const encoded = encodeURIComponent(label);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${lat},${lng}&q=${encoded}`
        : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) return fail('Could not open maps application.');
      await Linking.openURL(url);
      return ok();
    } catch (e) {
      return fail(`Failed to launch navigation: ${String(e)}`);
    }
  },

  async callPhone(phone: string): Promise<AppResult<void>> {
    const clean = phone.trim();
    if (!clean) return fail('Phone number is not available.');
    const url = `tel:${clean}`;
    try {
      await Linking.openURL(url);
      return ok();
    } catch (e) {
      return fail(`Failed to open phone dialer: ${String(e)}`);
    }
  },
};

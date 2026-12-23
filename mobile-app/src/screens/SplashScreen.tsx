import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppConfig } from '../constants/config';
import { AppColors } from '../constants/theme';

export const SplashScreen: React.FC = () => (
  <View style={styles.container}>
    <View style={styles.iconCircle}>
      <Ionicons name="paw" size={64} color="#FFFFFF" />
    </View>
    <Text style={styles.title}>{AppConfig.appName}</Text>
    <Text style={styles.tagline}>{AppConfig.appTagline}</Text>
    <ActivityIndicator size="large" color="#FFFFFF" style={{ marginTop: 32 }} />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.78)',
    marginTop: 6,
    textAlign: 'center',
  },
});

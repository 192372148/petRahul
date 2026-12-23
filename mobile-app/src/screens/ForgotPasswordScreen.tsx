import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AppColors, Radius } from '../constants/theme';
import { RootStackParamList } from '../navigation/AppNavigator';
import { AuthService } from '../services/authService';
import { emailSchema } from '../utils/validators';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      Alert.alert('Invalid Email', parsed.error.issues[0]?.message ?? 'Enter a valid email.');
      return;
    }
    setLoading(true);
    const res = await AuthService.sendPasswordResetEmail(email);
    setLoading(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not send reset email.');
      return;
    }
    setSent(true);
  };

  return (
    <View style={styles.container}>
      {sent ? (
        <View style={styles.box}>
          <Ionicons name="mail-open-outline" size={60} color={AppColors.primary} />
          <Text style={styles.title}>Reset Link Sent</Text>
          <Text style={styles.msg}>
            We sent a password reset link to {email.trim()}. Open it on this device to set a new password.
          </Text>
          <TouchableOpacity style={styles.btn} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.btnText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.box}>
          <Ionicons name="lock-open-outline" size={54} color={AppColors.primary} />
          <Text style={styles.title}>Reset Your Password</Text>
          <Text style={styles.msg}>
            Enter your account email and we will send you a password reset link.
          </Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="you@example.com"
          />
          <TouchableOpacity style={styles.btn} disabled={loading} onPress={handleSend}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Send Reset Link</Text>}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background, justifyContent: 'center', padding: 24 },
  box: { alignItems: 'center', backgroundColor: AppColors.surfaceContainerLowest, padding: 24, borderRadius: Radius.xl },
  title: { fontSize: 20, fontWeight: '700', color: AppColors.onSurface, marginTop: 14 },
  msg: { fontSize: 13.5, color: AppColors.onSurfaceVariant, textAlign: 'center', marginTop: 8, marginBottom: 18 },
  input: {
    width: '100%',
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  btn: {
    width: '100%',
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

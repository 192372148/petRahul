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
import { useAppState } from '../context/AppContext';
import { RootStackParamList } from '../navigation/AppNavigator';
import { AuthService } from '../services/authService';
import { resetPasswordSchema } from '../utils/validators';

type Props = NativeStackScreenProps<RootStackParamList, 'ResetPassword'>;

export const ResetPasswordScreen: React.FC<Props> = ({ navigation }) => {
  const { clearPasswordRecoveryFlag } = useAppState();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword: confirm });
    if (!parsed.success) {
      Alert.alert('Validation Error', parsed.error.issues[0]?.message ?? 'Invalid password.');
      return;
    }
    setLoading(true);
    const res = await AuthService.updatePassword(password);
    setLoading(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not update password.');
      return;
    }
    clearPasswordRecoveryFlag();
    Alert.alert('Success', 'Password updated successfully!', [
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.box}>
        <Ionicons name="shield-checkmark-outline" size={54} color={AppColors.primary} />
        <Text style={styles.title}>Create a Strong Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="New password (8+ chars, letters & numbers)"
        />
        <TextInput
          style={styles.input}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          placeholder="Confirm new password"
        />
        <TouchableOpacity style={styles.btn} disabled={loading} onPress={handleUpdate}>
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnText}>Update Password</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background, justifyContent: 'center', padding: 24 },
  box: { alignItems: 'center', backgroundColor: AppColors.surfaceContainerLowest, padding: 24, borderRadius: Radius.xl },
  title: { fontSize: 20, fontWeight: '700', color: AppColors.onSurface, marginTop: 12, marginBottom: 18 },
  input: {
    width: '100%',
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  btn: {
    width: '100%',
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

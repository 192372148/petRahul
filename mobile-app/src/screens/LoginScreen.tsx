import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AppConfig } from '../constants/config';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { RootStackParamList } from '../navigation/AppNavigator';
import { AuthService } from '../services/authService';
import { loginSchema } from '../utils/validators';
import { z } from 'zod';

type LoginForm = z.infer<typeof loginSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { signIn } = useAppState();
  const [obscure, setObscure] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showResend, setShowResend] = useState(false);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    setSubmitting(true);
    setShowResend(false);
    const res = await signIn(values.email, values.password);
    setSubmitting(false);

    if (res.isFailure) {
      const msg = res.error ?? 'Login failed.';
      if (msg.toLowerCase().includes('verify your email')) {
        setShowResend(true);
      }
      Alert.alert('Sign In Error', msg);
    }
  };

  const handleResend = async () => {
    const email = getValues('email').trim();
    if (!email) {
      Alert.alert('Email Required', 'Enter your email address first.');
      return;
    }
    const res = await AuthService.resendVerificationEmail(email);
    if (res.isSuccess) {
      Alert.alert('Sent', 'Verification email resent. Check your inbox.');
    } else {
      Alert.alert('Error', res.error ?? 'Could not resend verification email.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBox}>
          <Ionicons name="paw" size={64} color={AppColors.primary} />
          <Text style={styles.title}>{AppConfig.appName}</Text>
          <Text style={styles.tagline}>{AppConfig.appTagline}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome Back</Text>

          <Text style={styles.label}>Email Address</Text>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={onChange}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
              />
            )}
          />
          {errors.email ? <Text style={styles.errText}>{errors.email.message}</Text> : null}

          <Text style={styles.label}>Password</Text>
          <View style={styles.passRow}>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry={obscure}
                  placeholder="Enter password"
                />
              )}
            />
            <TouchableOpacity style={styles.eyeBtn} onPress={() => setObscure(!obscure)}>
              <Ionicons name={obscure ? 'eye-outline' : 'eye-off-outline'} size={20} color={AppColors.onSurfaceVariant} />
            </TouchableOpacity>
          </View>
          {errors.password ? <Text style={styles.errText}>{errors.password.message}</Text> : null}

          <TouchableOpacity
            style={styles.forgotLink}
            onPress={() => navigation.navigate('ForgotPassword')}
          >
            <Text style={styles.linkText}>Forgot Password?</Text>
          </TouchableOpacity>

          {showResend ? (
            <TouchableOpacity style={styles.outlineBtn} onPress={handleResend}>
              <Text style={styles.outlineBtnText}>Resend Verification Email</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}
            disabled={submitting}
            onPress={handleSubmit(onSubmit)}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.registerLink}
          onPress={() => navigation.navigate('Register')}
        >
          <Text style={styles.linkText}>Don&apos;t have an account? Create one</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AppColors.background },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brandBox: { alignItems: 'center', marginBottom: 28 },
  title: { fontSize: 28, fontWeight: '700', color: AppColors.primary, marginTop: 10 },
  tagline: { fontSize: 13.5, color: AppColors.onSurfaceVariant, marginTop: 4 },
  card: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: AppColors.onSurface, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface, marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  passRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyeBtn: { padding: 10 },
  errText: { color: AppColors.error, fontSize: 12, marginTop: 4 },
  forgotLink: { alignSelf: 'flex-end', marginTop: 10, marginBottom: 16 },
  linkText: { color: AppColors.primary, fontWeight: '600', fontSize: 13.5 },
  primaryBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  outlineBtn: {
    borderColor: AppColors.primary,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  outlineBtnText: { color: AppColors.primary, fontWeight: '600' },
  registerLink: { alignItems: 'center', marginTop: 22 },
});

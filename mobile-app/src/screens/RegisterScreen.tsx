import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { RootStackParamList } from '../navigation/AppNavigator';
import { registerSchema } from '../utils/validators';
import { z } from 'zod';

type RegisterForm = z.infer<typeof registerSchema>;
type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

const ROLES: { value: RegisterForm['role']; label: string }[] = [
  { value: 'citizen', label: 'Citizen' },
  { value: 'rescuer', label: 'Rescuer / Volunteer' },
  { value: 'veterinarian', label: 'Veterinarian' },
  { value: 'shelter', label: 'Shelter / NGO' },
];

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const { register: signUpUser, fetchCurrentUser } = useAppState();
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      city: '',
      role: 'citizen',
      specialization: '',
      licenseNumber: '',
      password: '',
      confirmPassword: '',
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterForm) => {
    setSubmitting(true);
    const res = await signUpUser({
      name: values.name,
      email: values.email,
      phone: values.phone,
      city: values.city,
      password: values.password,
      role: values.role,
      specialization: values.specialization,
      licenseNumber: values.licenseNumber,
    });
    setSubmitting(false);

    if (res.isFailure || !res.data) {
      Alert.alert('Registration Failed', res.error ?? 'Please try again.');
      return;
    }

    if (res.data.needsEmailVerification) {
      Alert.alert(
        'Verify Your Email',
        'Account created! Please check your email to verify your account before logging in.',
        [{ text: 'OK', onPress: () => navigation.navigate('Login') }],
      );
    } else {
      await fetchCurrentUser();
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Join Our Mission</Text>
      <Text style={styles.subtitle}>
        Create an account to report, rescue, treat, or shelter animals.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Full Name</Text>
        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, value } }) => (
            <TextInput style={styles.input} value={value} onChangeText={onChange} placeholder="Full Name" />
          )}
        />
        {errors.name ? <Text style={styles.err}>{errors.name.message}</Text> : null}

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
        {errors.email ? <Text style={styles.err}>{errors.email.message}</Text> : null}

        <Text style={styles.label}>Phone Number</Text>
        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, value } }) => (
            <TextInput style={styles.input} value={value} onChangeText={onChange} keyboardType="phone-pad" placeholder="+91 9876543210" />
          )}
        />
        {errors.phone ? <Text style={styles.err}>{errors.phone.message}</Text> : null}

        <Text style={styles.label}>City</Text>
        <Controller
          control={control}
          name="city"
          render={({ field: { onChange, value } }) => (
            <TextInput style={styles.input} value={value} onChangeText={onChange} placeholder="Your city" />
          )}
        />
        {errors.city ? <Text style={styles.err}>{errors.city.message}</Text> : null}

        <Text style={styles.label}>Account Role</Text>
        <Controller
          control={control}
          name="role"
          render={({ field: { onChange, value } }) => (
            <View style={styles.roleWrap}>
              {ROLES.map((r) => {
                const active = value === r.value;
                return (
                  <TouchableOpacity
                    key={r.value}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => onChange(r.value)}
                  >
                    <Text style={[styles.roleText, active && { color: '#FFFFFF' }]}>{r.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        />

        {selectedRole !== 'citizen' ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteText}>
              Staff accounts require admin verification before full privileges are activated.
            </Text>
            <Controller
              control={control}
              name="specialization"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={[styles.input, { marginTop: 10 }]}
                  value={value}
                  onChangeText={onChange}
                  placeholder="Specialization / Organization (Optional)"
                />
              )}
            />
            <Controller
              control={control}
              name="licenseNumber"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={[styles.input, { marginTop: 10 }]}
                  value={value}
                  onChangeText={onChange}
                  placeholder="License / Registration ID (Optional)"
                />
              )}
            />
          </View>
        ) : null}

        <Text style={styles.label}>Password (8+ chars, letters & numbers)</Text>
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, value } }) => (
            <TextInput style={styles.input} value={value} onChangeText={onChange} secureTextEntry placeholder="Password" />
          )}
        />
        {errors.password ? <Text style={styles.err}>{errors.password.message}</Text> : null}

        <Text style={styles.label}>Confirm Password</Text>
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, value } }) => (
            <TextInput style={styles.input} value={value} onChangeText={onChange} secureTextEntry placeholder="Confirm Password" />
          )}
        />
        {errors.confirmPassword ? <Text style={styles.err}>{errors.confirmPassword.message}</Text> : null}

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
          disabled={submitting}
          onPress={handleSubmit(onSubmit)}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Create Account</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 20, backgroundColor: AppColors.background },
  title: { fontSize: 26, fontWeight: '700', color: AppColors.primary },
  subtitle: { fontSize: 13.5, color: AppColors.onSurfaceVariant, marginTop: 4, marginBottom: 18 },
  card: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
  },
  label: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  err: { color: AppColors.error, fontSize: 12, marginTop: 4 },
  roleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    backgroundColor: AppColors.surface,
  },
  roleChipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  roleText: { fontSize: 12.5, fontWeight: '600', color: AppColors.onSurface },
  noteBox: {
    backgroundColor: AppColors.surfaceContainerLow,
    borderRadius: Radius.md,
    padding: 12,
    marginTop: 12,
  },
  noteText: { fontSize: 12, color: AppColors.onSurfaceVariant },
  submitBtn: {
    marginTop: 22,
    backgroundColor: AppColors.secondary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});

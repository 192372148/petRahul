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
import { Ionicons } from '@expo/vector-icons';
import { AppConstants } from '../constants/appConstants';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { DatabaseService } from '../services/databaseService';

export const DonateScreen: React.FC = () => {
  const { currentUser } = useAppState();
  const [amount, setAmount] = useState('500');
  const [purpose, setPurpose] = useState<string>(AppConstants.donationPurposes[0]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handlePledge = async () => {
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Invalid Amount', 'Please enter an amount greater than 0.');
      return;
    }
    setSubmitting(true);
    const res = await DatabaseService.createDonationPledge({
      donorId: currentUser?.id,
      donorName: currentUser?.name ?? 'Supporter',
      amount: parsed,
      purpose,
      notes: notes.trim(),
    });
    setSubmitting(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Could not record pledge.');
    } else {
      setNotes('');
      Alert.alert(
        'Thank You!',
        'Your donation pledge has been recorded. Our team will share payment details.',
      );
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.hero}>
        <Ionicons name="heart" size={34} color="#FFFFFF" />
        <Text style={styles.heroTitle}>Every contribution saves lives</Text>
        <Text style={styles.heroSub}>
          Funds support emergency surgery, medicine, vaccinations, and shelter care.
        </Text>
      </View>

      <View style={styles.noteBox}>
        <Text style={styles.noteText}>
          Note: Online card/UPI payment gateway keys are not connected yet. Submitting here safely records your pledge in Supabase without charging any card.
        </Text>
      </View>

      <View style={styles.chipRow}>
        {['250', '500', '1000', '2500'].map((amt) => (
          <TouchableOpacity
            key={amt}
            style={[styles.chip, amount === amt && styles.chipActive]}
            onPress={() => setAmount(amt)}
          >
            <Text style={[styles.chipText, amount === amt && { color: '#FFFFFF' }]}>
              ₹{amt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.input}
        value={amount}
        onChangeText={setAmount}
        keyboardType="numeric"
        placeholder="Amount (INR)"
      />

      <Text style={styles.label}>Purpose</Text>
      <View style={styles.chipRow}>
        {AppConstants.donationPurposes.map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.chip, purpose === p && styles.chipActive]}
            onPress={() => setPurpose(p)}
          >
            <Text style={[styles.chipText, purpose === p && { color: '#FFFFFF' }]}>
              {p.replace(/_/g, ' ').toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={[styles.input, { height: 80, textAlignVertical: 'top', marginTop: 12 }]}
        value={notes}
        onChangeText={setNotes}
        multiline
        placeholder="Message / Dedication (Optional)"
      />

      <TouchableOpacity style={styles.btn} disabled={submitting} onPress={handlePledge}>
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.btnText}>Record Donation Pledge</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  hero: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.xl,
    padding: 20,
    marginBottom: 14,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', marginTop: 8 },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 13, marginTop: 4 },
  noteBox: {
    backgroundColor: AppColors.surfaceContainerLow,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  noteText: { fontSize: 12, color: AppColors.onSurfaceVariant },
  label: { fontSize: 13, fontWeight: '600', color: AppColors.onSurface, marginTop: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    backgroundColor: AppColors.surfaceContainerLowest,
  },
  chipActive: { backgroundColor: AppColors.primary, borderColor: AppColors.primary },
  chipText: { fontSize: 11.5, fontWeight: '700', color: AppColors.onSurface },
  input: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  btn: {
    marginTop: 16,
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

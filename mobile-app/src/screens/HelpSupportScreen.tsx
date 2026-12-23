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
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { DatabaseService } from '../services/databaseService';

export const HelpSupportScreen: React.FC = () => {
  const { currentUser } = useAppState();
  const [availability, setAvailability] = useState('');
  const [skills, setSkills] = useState('');
  const [experience, setExperience] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!currentUser || !availability.trim() || !skills.trim()) {
      Alert.alert('Validation', 'Availability and skills are required.');
      return;
    }
    setSubmitting(true);
    const res = await DatabaseService.submitVolunteerApplication({
      userId: currentUser.id,
      availability: availability.trim(),
      skills: skills.trim(),
      experience: experience.trim(),
    });
    setSubmitting(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Failed to submit.');
    } else {
      setAvailability('');
      setSkills('');
      setExperience('');
      Alert.alert('Submitted', 'Volunteer application submitted!');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.heading}>Frequently Asked Questions</Text>
      <View style={styles.faqCard}>
        <Text style={styles.q}>How quickly will a rescuer respond?</Text>
        <Text style={styles.a}>
          Critical emergencies are prioritized immediately to available nearby rescuers.
        </Text>
      </View>
      <View style={styles.faqCard}>
        <Text style={styles.q}>How do staff accounts get verified?</Text>
        <Text style={styles.a}>
          An administrator reviews your credentials and activates verified status.
        </Text>
      </View>
      <View style={styles.faqCard}>
        <Text style={styles.q}>Can I cancel a rescue report I submitted?</Text>
        <Text style={styles.a}>
          Yes, open your report and tap Cancel Report while it is still open.
        </Text>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.heading}>Apply to Volunteer</Text>
        <TextInput
          style={styles.input}
          value={availability}
          onChangeText={setAvailability}
          placeholder="Availability (e.g., Weekends, Evenings)"
        />
        <TextInput
          style={styles.input}
          value={skills}
          onChangeText={setSkills}
          placeholder="Skills (e.g., Driving, First Aid, Fostering)"
        />
        <TextInput
          style={[styles.input, { height: 74, textAlignVertical: 'top' }]}
          value={experience}
          onChangeText={setExperience}
          multiline
          placeholder="Experience (Optional)"
        />
        <TouchableOpacity style={styles.btn} disabled={submitting} onPress={handleSubmit}>
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.btnText}>Submit Volunteer Application</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  heading: { fontSize: 18, fontWeight: '700', color: AppColors.onSurface, marginBottom: 10 },
  faqCard: {
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 14,
    marginBottom: 10,
  },
  q: { fontSize: 14, fontWeight: '700', color: AppColors.onSurface },
  a: { fontSize: 13, color: AppColors.onSurfaceVariant, marginTop: 4 },
  formCard: {
    marginTop: 14,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
    padding: 16,
  },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  btn: {
    backgroundColor: AppColors.primary,
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700' },
});

import {
  canCitizenCancel,
  canTransitionStatus,
  isOpenForRescuer,
  parseRescueStatus,
  parseUserRole,
  roleRequiresVerification,
} from '../src/models/types';
import { mapAnimal, mapRescueCase, mapUser } from '../src/models/mappers';
import {
  emailSchema,
  friendlyAuthError,
  passwordSchema,
  phoneSchema,
} from '../src/utils/validators';

describe('Validators (Zod)', () => {
  test('validates email addresses', () => {
    expect(emailSchema.safeParse('').success).toBe(false);
    expect(emailSchema.safeParse('invalid').success).toBe(false);
    expect(emailSchema.safeParse('rescuer@savethepaws.org').success).toBe(true);
  });

  test('enforces password complexity (8+ chars, letters & numbers)', () => {
    expect(passwordSchema.safeParse('short1').success).toBe(false);
    expect(passwordSchema.safeParse('onlyletters').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
    expect(passwordSchema.safeParse('SafePaws1').success).toBe(true);
  });

  test('validates phone numbers', () => {
    expect(phoneSchema.safeParse('123').success).toBe(false);
    expect(phoneSchema.safeParse('+91 9876543210').success).toBe(true);
  });

  test('translates auth errors into friendly messages', () => {
    expect(friendlyAuthError('Invalid login credentials')).toContain(
      'Incorrect email or password',
    );
    expect(friendlyAuthError('Email not confirmed')).toContain('verify your email');
  });
});

describe('Models, Mappers & Workflow Rules', () => {
  test('parseUserRole handles case and unknown values safely', () => {
    expect(parseUserRole('ADMIN')).toBe('admin');
    expect(parseUserRole('unknown_role')).toBe('citizen');
    expect(roleRequiresVerification('rescuer')).toBe(true);
    expect(roleRequiresVerification('citizen')).toBe(false);
  });

  test('mapUser maps Supabase row cleanly', () => {
    const user = mapUser({
      id: 'u1',
      name: 'Asha',
      email: 'asha@example.com',
      phone: '9876543210',
      role: 'veterinarian',
      city: 'Pune',
      is_verified: true,
    });
    expect(user.role).toBe('veterinarian');
    expect(user.isVerified).toBe(true);
    expect(user.isActive).toBe(true);
  });

  test('mapAnimal preserves photos and adoption flags', () => {
    const animal = mapAnimal({
      id: 'a1',
      name: 'Buddy',
      species: 'Dog',
      condition: 'Recovering',
      status: 'Available for Adoption',
      photos: ['https://example.com/1.jpg'],
      is_vaccinated: true,
      is_available_for_adoption: true,
    });
    expect(animal.photos).toEqual(['https://example.com/1.jpg']);
    expect(animal.isAvailableForAdoption).toBe(true);
  });

  test('mapRescueCase handles missing joined animal safely', () => {
    const rc = mapRescueCase({
      id: 'abc12345',
      animal_id: 'a1',
      emergency_level: 'critical',
      location_address: 'Park Gate',
      latitude: 12.9716,
      longitude: 77.5946,
      reporter_id: 'u1',
      status: 'pending',
      media_urls: ['https://example.com/p.jpg'],
    });
    expect(rc.status).toBe('reported');
    expect(rc.emergencyLevel).toBe('critical');
    expect(rc.displayCode).toBe('AR-ABC12345');
  });

  test('RescueStatus enforces valid lifecycle transitions and role handoffs', () => {
    expect(parseRescueStatus('pending')).toBe('reported');
    expect(isOpenForRescuer('reported')).toBe(true);
    expect(isOpenForRescuer('accepted')).toBe(false);
    expect(canTransitionStatus('reported', 'verified')).toBe(true);
    expect(canTransitionStatus('reported', 'completed')).toBe(false);
    expect(canTransitionStatus('accepted', 'inProgress')).toBe(true);
    expect(canTransitionStatus('inProgress', 'rescued')).toBe(true);
    expect(canTransitionStatus('rescued', 'medical')).toBe(true);
    expect(canTransitionStatus('medical', 'completed')).toBe(true);
    expect(canCitizenCancel('reported')).toBe(true);
    expect(canCitizenCancel('rescued')).toBe(false);
  });

  test('Role verification rules and handoff fields map cleanly', () => {
    expect(roleRequiresVerification('rescuer')).toBe(true);
    expect(roleRequiresVerification('veterinarian')).toBe(true);
    expect(roleRequiresVerification('shelter')).toBe(true);
    expect(roleRequiresVerification('citizen')).toBe(false);
    expect(roleRequiresVerification('admin')).toBe(false);

    const rc = mapRescueCase({
      id: 'case-999',
      animal_id: 'a9',
      emergency_level: 'high',
      location_address: 'MG Road',
      latitude: 12.97,
      longitude: 77.59,
      reporter_id: 'u1',
      rescuer_id: 'u2',
      vet_id: 'u3',
      shelter_id: 'u4',
      status: 'medical',
    });
    expect(rc.vetId).toBe('u3');
    expect(rc.shelterId).toBe('u4');
    expect(rc.status).toBe('medical');
  });
});

export type UserRole = 'citizen' | 'rescuer' | 'veterinarian' | 'shelter' | 'admin';

export type EmergencyLevel = 'low' | 'medium' | 'high' | 'critical';

export type RescueStatus =
  | 'pending'
  | 'reported'
  | 'verified'
  | 'assigned'
  | 'accepted'
  | 'onTheWay'
  | 'inProgress'
  | 'rescued'
  | 'medical'
  | 'completed'
  | 'cancelled';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  city: string;
  profile_image: string | null;
  is_available: boolean;
  rating: number;
  is_verified: boolean;
  is_active: boolean;
  specialization: string | null;
  license_number: string | null;
  bio: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export interface Animal {
  id: string;
  name: string | null;
  species: string;
  condition: string;
  breed: string | null;
  age: string | null;
  gender: string | null;
  description: string | null;
  status: string;
  health_status: string;
  shelter_id: string | null;
  shelter_profile_id: string | null;
  photos: string[];
  is_vaccinated: boolean;
  is_available_for_adoption: boolean;
  microchipped: boolean;
  neutered: boolean;
  weight_kg: number | null;
  color: string | null;
  intake_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface RescueCase {
  id: string;
  report_code: string | null;
  animal_id: string;
  emergency_level: EmergencyLevel;
  location_address: string;
  latitude: number;
  longitude: number;
  reporter_id: string;
  rescuer_id: string | null;
  vet_id: string | null;
  shelter_id: string | null;
  status: RescueStatus;
  reported_at: string;
  description: string | null;
  media_urls: string[];
  rescue_proof_urls: string[];
  rescue_notes: string | null;
  rejection_reason: string | null;
  cancelled_reason: string | null;
  verified_at: string | null;
  assigned_at: string | null;
  accepted_at: string | null;
  rescued_at: string | null;
  completed_at: string | null;
  updated_at: string;
  animals?: {
    id: string;
    name: string | null;
    species: string;
    condition: string;
    photos: string[];
  } | null;
  reporter?: {
    name: string;
    phone: string;
  } | null;
  rescuer?: {
    name: string;
    phone: string;
  } | null;
}

export interface AdoptionApplication {
  id: string;
  animal_id: string;
  applicant_id: string;
  shelter_id: string | null;
  status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'withdrawn';
  applicant_address: string;
  living_situation: string;
  experience: string | null;
  has_other_pets: boolean;
  reason_for_adoption: string;
  review_notes: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  animals?: {
    name: string | null;
    species: string;
    photos: string[];
  } | null;
  applicant?: {
    name: string;
    email: string;
    phone: string;
  } | null;
}

export interface VolunteerApplication {
  id: string;
  user_id: string;
  availability: string;
  skills: string | null;
  experience: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  users?: {
    name: string;
    email: string;
    phone: string;
    city: string;
    role: UserRole;
  } | null;
}

export interface Donation {
  id: string;
  donor_id: string | null;
  donor_name: string;
  amount: number;
  currency: string;
  purpose: string;
  status: 'pledged' | 'completed' | 'cancelled';
  notes: string | null;
  created_at: string;
}

export interface Shelter {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  phone: string | null;
  email: string | null;
  total_capacity: number;
  current_occupancy: number;
  is_verified: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  related_case_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  users?: { name: string } | null;
}

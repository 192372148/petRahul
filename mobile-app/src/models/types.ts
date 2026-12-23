export type UserRole = 'citizen' | 'rescuer' | 'veterinarian' | 'shelter' | 'admin';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  citizen: 'Citizen',
  rescuer: 'Rescuer / Volunteer',
  veterinarian: 'Veterinarian',
  shelter: 'Shelter / NGO',
  admin: 'Administrator',
};

export function parseUserRole(raw?: string | null): UserRole {
  const norm = (raw ?? 'citizen').trim().toLowerCase();
  if (
    norm === 'citizen' ||
    norm === 'rescuer' ||
    norm === 'veterinarian' ||
    norm === 'shelter' ||
    norm === 'admin'
  ) {
    return norm;
  }
  return 'citizen';
}

export function roleRequiresVerification(role: UserRole): boolean {
  return role === 'rescuer' || role === 'veterinarian' || role === 'shelter';
}

export interface UserModel {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  city: string;
  profileImage?: string | null;
  isAvailable: boolean;
  rating: number;
  isVerified: boolean;
  isActive: boolean;
  specialization?: string | null;
  licenseNumber?: string | null;
  bio?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  createdAt?: string | null;
}

export interface AnimalModel {
  id: string;
  name: string;
  species: string;
  condition: string;
  breed?: string | null;
  age?: string | null;
  gender?: string | null;
  photos: string[];
  description?: string | null;
  status: string;
  healthStatus: string;
  shelterId?: string | null;
  shelterProfileId?: string | null;
  isVaccinated: boolean;
  isAvailableForAdoption: boolean;
  microchipped: boolean;
  neutered: boolean;
  weightKg?: number | null;
  color?: string | null;
  intakeDate?: string | null;
  createdAt?: string | null;
}

export type EmergencyLevel = 'low' | 'medium' | 'high' | 'critical';

export type RescueStatus =
  | 'reported'
  | 'verified'
  | 'assigned'
  | 'accepted'
  | 'inProgress'
  | 'rescued'
  | 'medical'
  | 'completed'
  | 'cancelled';

export const RESCUE_STATUS_LABELS: Record<RescueStatus, string> = {
  reported: 'Reported',
  verified: 'Verified',
  assigned: 'Assigned',
  accepted: 'Accepted',
  inProgress: 'In Progress',
  rescued: 'Rescued',
  medical: 'Medical Care',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function parseRescueStatus(raw?: string | null): RescueStatus {
  const norm = (raw ?? 'reported').trim().toLowerCase();
  switch (norm) {
    case 'pending':
    case 'reported':
      return 'reported';
    case 'verified':
      return 'verified';
    case 'assigned':
      return 'assigned';
    case 'accepted':
      return 'accepted';
    case 'ontheway':
    case 'inprogress':
    case 'in_progress':
      return 'inProgress';
    case 'rescued':
      return 'rescued';
    case 'medical':
      return 'medical';
    case 'completed':
      return 'completed';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'reported';
  }
}

export function isCaseActive(status: RescueStatus): boolean {
  return status !== 'completed' && status !== 'cancelled';
}

export function isOpenForRescuer(status: RescueStatus): boolean {
  return status === 'reported' || status === 'verified';
}

export function canCitizenCancel(status: RescueStatus): boolean {
  return status === 'reported' || status === 'verified' || status === 'assigned';
}

export function getAllowedNextStatuses(status: RescueStatus): RescueStatus[] {
  switch (status) {
    case 'reported':
      return ['verified', 'assigned', 'cancelled'];
    case 'verified':
      return ['assigned', 'accepted', 'cancelled'];
    case 'assigned':
      return ['accepted', 'verified', 'cancelled'];
    case 'accepted':
      return ['inProgress', 'verified', 'cancelled'];
    case 'inProgress':
      return ['rescued', 'cancelled'];
    case 'rescued':
      return ['medical', 'completed'];
    case 'medical':
      return ['completed'];
    case 'completed':
    case 'cancelled':
      return [];
  }
}

export function canTransitionStatus(from: RescueStatus, to: RescueStatus): boolean {
  return getAllowedNextStatuses(from).includes(to);
}

export function getWorkflowStep(status: RescueStatus): number {
  switch (status) {
    case 'reported':
      return 0;
    case 'verified':
      return 1;
    case 'assigned':
      return 2;
    case 'accepted':
      return 3;
    case 'inProgress':
      return 4;
    case 'rescued':
    case 'medical':
      return 5;
    case 'completed':
      return 6;
    case 'cancelled':
      return -1;
  }
}

export interface RescueCaseModel {
  id: string;
  reportCode: string;
  displayCode: string;
  animal: AnimalModel;
  emergencyLevel: EmergencyLevel;
  locationAddress: string;
  latitude: number;
  longitude: number;
  reporterId: string;
  rescuerId?: string | null;
  vetId?: string | null;
  shelterId?: string | null;
  status: RescueStatus;
  reportedAt: string;
  description: string;
  mediaUrls: string[];
  rescueProofUrls: string[];
  rescueNotes?: string | null;
  rejectionReason?: string | null;
  cancelledReason?: string | null;
  reporterName?: string | null;
  reporterPhone?: string | null;
  rescuerName?: string | null;
  rescuerPhone?: string | null;
}

export interface ShelterModel {
  id: string;
  ownerId: string;
  name: string;
  description?: string | null;
  address: string;
  city: string;
  phone?: string | null;
  email?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  totalCapacity: number;
  currentOccupancy: number;
  isVerified: boolean;
  imageUrl?: string | null;
}

export interface MedicalRecordModel {
  id: string;
  animalId: string;
  caseId?: string | null;
  vetId: string;
  examinationNotes: string;
  diagnosis: string;
  treatment: string;
  prescription?: string | null;
  healthStatus: string;
  followUpDate?: string | null;
  documentPaths: string[];
  temperatureC?: number | null;
  weightKg?: number | null;
  createdAt: string;
  vetName?: string | null;
  animalSpecies?: string | null;
}

export interface VaccinationModel {
  id: string;
  animalId: string;
  administeredBy?: string | null;
  vaccineName: string;
  batchNumber?: string | null;
  dateAdministered: string;
  nextDueDate?: string | null;
  notes?: string | null;
}

export interface AdoptionApplicationModel {
  id: string;
  animalId: string;
  applicantId: string;
  shelterId?: string | null;
  status: string;
  applicantAddress: string;
  livingSituation: string;
  experience?: string | null;
  hasOtherPets: boolean;
  reasonForAdoption: string;
  reviewNotes?: string | null;
  reviewedBy?: string | null;
  createdAt: string;
  animalName?: string | null;
  animalSpecies?: string | null;
  applicantName?: string | null;
  applicantPhone?: string | null;
  applicantEmail?: string | null;
}

export interface NotificationModel {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  relatedCaseId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface FeedbackModel {
  id?: string;
  caseId?: string | null;
  userId: string;
  rescuerId?: string | null;
  rating: number;
  comment?: string | null;
  createdAt?: string;
}

export interface RescueMessageModel {
  id: string;
  caseId: string;
  senderId: string;
  message: string;
  createdAt: string;
  senderName?: string | null;
  senderRole?: string | null;
}

export interface AuditLogModel {
  id: string;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface DonationModel {
  id: string;
  donorId?: string | null;
  donorName: string;
  amount: number;
  currency: string;
  purpose: string;
  status: string;
  notes?: string | null;
  createdAt: string;
}

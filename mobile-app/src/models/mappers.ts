import {
  AdoptionApplicationModel,
  AnimalModel,
  AuditLogModel,
  DonationModel,
  EmergencyLevel,
  MedicalRecordModel,
  NotificationModel,
  parseRescueStatus,
  parseUserRole,
  RescueCaseModel,
  RescueMessageModel,
  ShelterModel,
  UserModel,
  VaccinationModel,
} from '../models/types';

type RawRow = Record<string, unknown>;

export function mapUser(row: RawRow): UserModel {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? 'User'),
    email: String(row.email ?? ''),
    phone: String(row.phone ?? ''),
    role: parseUserRole(row.role as string | undefined),
    city: String(row.city ?? ''),
    profileImage: (row.profile_image as string) ?? null,
    isAvailable: row.is_available === true,
    rating: typeof row.rating === 'number' ? row.rating : Number(row.rating ?? 0),
    isVerified: row.is_verified === true,
    isActive: row.is_active !== false,
    specialization: (row.specialization as string) ?? null,
    licenseNumber: (row.license_number as string) ?? null,
    bio: (row.bio as string) ?? null,
    latitude: typeof row.latitude === 'number' ? row.latitude : null,
    longitude: typeof row.longitude === 'number' ? row.longitude : null,
    createdAt: (row.created_at as string) ?? null,
  };
}

export function mapAnimal(row: RawRow): AnimalModel {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? 'Unknown'),
    species: String(row.species ?? 'Animal'),
    condition: String(row.condition ?? 'Unknown'),
    breed: (row.breed as string) ?? null,
    age: (row.age as string) ?? null,
    gender: (row.gender as string) ?? null,
    photos: Array.isArray(row.photos) ? row.photos.map(String).filter(Boolean) : [],
    description: (row.description as string) ?? null,
    status: String(row.status ?? 'Reported'),
    healthStatus: String(row.health_status ?? 'needs_checkup'),
    shelterId: (row.shelter_id as string) ?? null,
    shelterProfileId: (row.shelter_profile_id as string) ?? null,
    isVaccinated: row.is_vaccinated === true,
    isAvailableForAdoption: row.is_available_for_adoption === true,
    microchipped: row.microchipped === true,
    neutered: row.neutered === true,
    weightKg: typeof row.weight_kg === 'number' ? row.weight_kg : null,
    color: (row.color as string) ?? null,
    intakeDate: (row.intake_date as string) ?? null,
    createdAt: (row.created_at as string) ?? null,
  };
}

function parseEmergencyLevel(raw?: string | null): EmergencyLevel {
  const norm = (raw ?? 'medium').toLowerCase();
  if (norm === 'low' || norm === 'medium' || norm === 'high' || norm === 'critical') {
    return norm;
  }
  return 'medium';
}

export function mapRescueCase(row: RawRow): RescueCaseModel {
  const id = String(row.id ?? '');
  const reportCode = String(row.report_code ?? '');
  const animalRaw = row.animals as RawRow | undefined;
  const animal: AnimalModel = animalRaw
    ? mapAnimal(animalRaw)
    : {
        id: String(row.animal_id ?? ''),
        name: 'Unknown',
        species: 'Animal',
        condition: 'Unknown',
        photos: [],
        status: 'Reported',
        healthStatus: 'needs_checkup',
        isVaccinated: false,
        isAvailableForAdoption: false,
        microchipped: false,
        neutered: false,
      };
  const reporter = row.reporter as RawRow | undefined;
  const rescuer = row.rescuer as RawRow | undefined;
  const displayCode = reportCode
    ? reportCode
    : `AR-${id.slice(0, 8).toUpperCase()}`;

  return {
    id,
    reportCode,
    displayCode,
    animal,
    emergencyLevel: parseEmergencyLevel(row.emergency_level as string | undefined),
    locationAddress: String(row.location_address ?? 'Unknown location'),
    latitude: Number(row.latitude ?? 0),
    longitude: Number(row.longitude ?? 0),
    reporterId: String(row.reporter_id ?? ''),
    rescuerId: (row.rescuer_id as string) ?? null,
    vetId: (row.vet_id as string) ?? null,
    shelterId: (row.shelter_id as string) ?? null,
    status: parseRescueStatus(row.status as string | undefined),
    reportedAt: String(row.reported_at ?? new Date().toISOString()),
    description: String(row.description ?? ''),
    mediaUrls: Array.isArray(row.media_urls) ? row.media_urls.map(String).filter(Boolean) : [],
    rescueProofUrls: Array.isArray(row.rescue_proof_urls)
      ? row.rescue_proof_urls.map(String).filter(Boolean)
      : [],
    rescueNotes: (row.rescue_notes as string) ?? null,
    rejectionReason: (row.rejection_reason as string) ?? null,
    cancelledReason: (row.cancelled_reason as string) ?? null,
    reporterName: (reporter?.name as string) ?? null,
    reporterPhone: (reporter?.phone as string) ?? null,
    rescuerName: (rescuer?.name as string) ?? null,
    rescuerPhone: (rescuer?.phone as string) ?? null,
  };
}

export function mapShelter(row: RawRow): ShelterModel {
  return {
    id: String(row.id ?? ''),
    ownerId: String(row.owner_id ?? ''),
    name: String(row.name ?? 'Shelter'),
    description: (row.description as string) ?? null,
    address: String(row.address ?? ''),
    city: String(row.city ?? ''),
    phone: (row.phone as string) ?? null,
    email: (row.email as string) ?? null,
    latitude: typeof row.latitude === 'number' ? row.latitude : null,
    longitude: typeof row.longitude === 'number' ? row.longitude : null,
    totalCapacity: Number(row.total_capacity ?? 20),
    currentOccupancy: Number(row.current_occupancy ?? 0),
    isVerified: row.is_verified === true,
    imageUrl: (row.image_url as string) ?? null,
  };
}

export function mapMedicalRecord(row: RawRow): MedicalRecordModel {
  const vet = row.users as RawRow | undefined;
  const animal = row.animals as RawRow | undefined;
  return {
    id: String(row.id ?? ''),
    animalId: String(row.animal_id ?? ''),
    caseId: (row.case_id as string) ?? null,
    vetId: String(row.vet_id ?? ''),
    examinationNotes: String(row.examination_notes ?? ''),
    diagnosis: String(row.diagnosis ?? ''),
    treatment: String(row.treatment ?? ''),
    prescription: (row.prescription as string) ?? null,
    healthStatus: String(row.health_status ?? 'under_treatment'),
    followUpDate: (row.follow_up_date as string) ?? null,
    documentPaths: Array.isArray(row.document_paths)
      ? row.document_paths.map(String).filter(Boolean)
      : [],
    temperatureC: typeof row.temperature_c === 'number' ? row.temperature_c : null,
    weightKg: typeof row.weight_kg === 'number' ? row.weight_kg : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    vetName: (vet?.name as string) ?? null,
    animalSpecies: (animal?.species as string) ?? null,
  };
}

export function mapVaccination(row: RawRow): VaccinationModel {
  return {
    id: String(row.id ?? ''),
    animalId: String(row.animal_id ?? ''),
    administeredBy: (row.administered_by as string) ?? null,
    vaccineName: String(row.vaccine_name ?? ''),
    batchNumber: (row.batch_number as string) ?? null,
    dateAdministered: String(row.date_administered ?? new Date().toISOString()),
    nextDueDate: (row.next_due_date as string) ?? null,
    notes: (row.notes as string) ?? null,
  };
}

export function mapAdoptionApplication(row: RawRow): AdoptionApplicationModel {
  const animal = row.animals as RawRow | undefined;
  const applicant = row.applicant as RawRow | undefined;
  return {
    id: String(row.id ?? ''),
    animalId: String(row.animal_id ?? ''),
    applicantId: String(row.applicant_id ?? ''),
    shelterId: (row.shelter_id as string) ?? null,
    status: String(row.status ?? 'pending'),
    applicantAddress: String(row.applicant_address ?? ''),
    livingSituation: String(row.living_situation ?? ''),
    experience: (row.experience as string) ?? null,
    hasOtherPets: row.has_other_pets === true,
    reasonForAdoption: String(row.reason_for_adoption ?? ''),
    reviewNotes: (row.review_notes as string) ?? null,
    reviewedBy: (row.reviewed_by as string) ?? null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    animalName: (animal?.name as string) ?? null,
    animalSpecies: (animal?.species as string) ?? null,
    applicantName: (applicant?.name as string) ?? null,
    applicantPhone: (applicant?.phone as string) ?? null,
    applicantEmail: (applicant?.email as string) ?? null,
  };
}

export function mapNotification(row: RawRow): NotificationModel {
  return {
    id: String(row.id ?? ''),
    userId: String(row.user_id ?? ''),
    title: String(row.title ?? ''),
    body: String(row.body ?? ''),
    type: String(row.type ?? 'info'),
    relatedCaseId: (row.related_case_id as string) ?? null,
    isRead: row.is_read === true,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapMessage(row: RawRow): RescueMessageModel {
  const sender = row.users as RawRow | undefined;
  return {
    id: String(row.id ?? ''),
    caseId: String(row.case_id ?? ''),
    senderId: String(row.sender_id ?? ''),
    message: String(row.message ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    senderName: (sender?.name as string) ?? null,
    senderRole: (sender?.role as string) ?? null,
  };
}

export function mapAuditLog(row: RawRow): AuditLogModel {
  const actor = row.users as RawRow | undefined;
  return {
    id: String(row.id ?? ''),
    actorId: (row.actor_id as string) ?? null,
    actorName: (actor?.name as string) ?? null,
    action: String(row.action ?? ''),
    entityType: String(row.entity_type ?? ''),
    entityId: (row.entity_id as string) ?? null,
    details:
      row.details && typeof row.details === 'object'
        ? (row.details as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapDonation(row: RawRow): DonationModel {
  return {
    id: String(row.id ?? ''),
    donorId: (row.donor_id as string) ?? null,
    donorName: String(row.donor_name ?? 'Supporter'),
    amount: Number(row.amount ?? 0),
    currency: String(row.currency ?? 'INR'),
    purpose: String(row.purpose ?? 'general_rescue'),
    status: String(row.status ?? 'pledged'),
    notes: (row.notes as string) ?? null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

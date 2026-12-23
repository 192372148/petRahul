import {
  mapAdoptionApplication,
  mapAnimal,
  mapAuditLog,
  mapDonation,
  mapMedicalRecord,
  mapMessage,
  mapRescueCase,
  mapShelter,
  mapUser,
  mapVaccination,
} from '../models/mappers';
import {
  AdoptionApplicationModel,
  AnimalModel,
  AuditLogModel,
  DonationModel,
  FeedbackModel,
  MedicalRecordModel,
  RescueCaseModel,
  RescueMessageModel,
  RescueStatus,
  ShelterModel,
  UserModel,
  UserRole,
  VaccinationModel,
} from '../models/types';
import { AppResult, fail, ok } from '../types/result';
import { supabase } from './supabase';

export const DatabaseService = {
  // ---------------------------------------------------------------------------
  // RESCUE CASES
  // ---------------------------------------------------------------------------
  async fetchRescueCases(): Promise<AppResult<RescueCaseModel[]>> {
    try {
      const { data, error } = await supabase
        .from('rescue_cases')
        .select(
          '*, animals(*), reporter:users!rescue_cases_reporter_id_fkey(name, phone), rescuer:users!rescue_cases_rescuer_id_fkey(name, phone)',
        )
        .order('reported_at', { ascending: false });

      if (error) {
        const fallback = await supabase
          .from('rescue_cases')
          .select('*, animals(*)')
          .order('reported_at', { ascending: false });
        if (fallback.error) {
          return fail(`Failed to load rescue cases: ${fallback.error.message}`);
        }
        return ok((fallback.data ?? []).map((r) => mapRescueCase(r as Record<string, unknown>)));
      }
      return ok((data ?? []).map((r) => mapRescueCase(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load rescue cases: ${String(e)}`);
    }
  },

  async createRescueCase(newCase: RescueCaseModel): Promise<AppResult<RescueCaseModel>> {
    try {
      const animalRes = await supabase.from('animals').insert({
        id: newCase.animal.id,
        name: newCase.animal.name,
        species: newCase.animal.species,
        condition: newCase.animal.condition,
        status: newCase.animal.status,
        photos: newCase.animal.photos,
        health_status: newCase.animal.healthStatus,
      });
      if (animalRes.error) {
        return fail(`Could not save animal: ${animalRes.error.message}`);
      }

      const { data, error } = await supabase
        .from('rescue_cases')
        .insert({
          id: newCase.id,
          report_code: newCase.reportCode,
          animal_id: newCase.animal.id,
          emergency_level: newCase.emergencyLevel,
          location_address: newCase.locationAddress,
          latitude: newCase.latitude,
          longitude: newCase.longitude,
          reporter_id: newCase.reporterId,
          status: newCase.status,
          reported_at: newCase.reportedAt,
          description: newCase.description,
          media_urls: newCase.mediaUrls,
        })
        .select('*, animals(*)')
        .single();

      if (error) {
        return fail(`Could not submit rescue report: ${error.message}`);
      }
      return ok(mapRescueCase(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Could not submit rescue report: ${String(e)}`);
    }
  },

  async updateCaseStatus(params: {
    caseId: string;
    newStatus: RescueStatus;
    rescueNotes?: string;
    rescueProofUrls?: string[];
    cancelledReason?: string;
    rejectionReason?: string;
    vetId?: string;
    shelterId?: string;
  }): Promise<AppResult<void>> {
    try {
      const now = new Date().toISOString();
      const payload: Record<string, unknown> = {
        status: params.newStatus,
      };
      if (params.rescueNotes !== undefined) payload.rescue_notes = params.rescueNotes;
      if (params.rescueProofUrls !== undefined) payload.rescue_proof_urls = params.rescueProofUrls;
      if (params.cancelledReason !== undefined) payload.cancelled_reason = params.cancelledReason;
      if (params.rejectionReason !== undefined) payload.rejection_reason = params.rejectionReason;
      if (params.vetId !== undefined) payload.vet_id = params.vetId;
      if (params.shelterId !== undefined) payload.shelter_id = params.shelterId;
      if (params.newStatus === 'verified') payload.verified_at = now;
      if (params.newStatus === 'assigned') payload.assigned_at = now;
      if (params.newStatus === 'accepted') payload.accepted_at = now;
      if (params.newStatus === 'rescued') payload.rescued_at = now;
      if (params.newStatus === 'completed') payload.completed_at = now;

      const { data, error } = await supabase
        .from('rescue_cases')
        .update(payload)
        .eq('id', params.caseId)
        .select('animal_id')
        .maybeSingle();

      if (error) return fail(`Could not update case status: ${error.message}`);

      if (data?.animal_id && params.newStatus === 'rescued') {
        await supabase
          .from('animals')
          .update({ status: 'Rescued' })
          .eq('id', String(data.animal_id));
      }
      return ok();
    } catch (e) {
      return fail(`Could not update case status: ${String(e)}`);
    }
  },

  async assignRescuer(params: {
    caseId: string;
    rescuerId: string;
    assignedBy?: string;
    autoAccept?: boolean;
  }): Promise<AppResult<void>> {
    try {
      if (params.autoAccept) {
        const rpcRes = await supabase.rpc('accept_rescue_mission', {
          p_case_id: params.caseId,
        });
        if (!rpcRes.error) return ok();
        if (rpcRes.error.code !== 'PGRST202') {
          return fail(rpcRes.error.message);
        }
      }

      const now = new Date().toISOString();
      const nextStatus: RescueStatus = params.autoAccept ? 'accepted' : 'assigned';

      let query = supabase
        .from('rescue_cases')
        .update({
          rescuer_id: params.rescuerId,
          status: nextStatus,
          assigned_at: now,
          ...(params.autoAccept ? { accepted_at: now } : {}),
        })
        .eq('id', params.caseId);

      if (params.autoAccept) {
        query = query.is('rescuer_id', null);
      }

      const { data, error } = await query.select('id').maybeSingle();
      if (error) return fail(`Could not assign rescuer: ${error.message}`);
      if (!data) {
        return fail(
          params.autoAccept
            ? 'This rescue case has already been accepted by another rescuer.'
            : 'Rescue case could not be found.',
        );
      }

      await supabase.from('rescue_assignments').insert({
        case_id: params.caseId,
        rescuer_id: params.rescuerId,
        assigned_by: params.assignedBy ?? params.rescuerId,
        status: params.autoAccept ? 'accepted' : 'assigned',
        ...(params.autoAccept ? { responded_at: now } : {}),
      });

      return ok();
    } catch (e) {
      return fail(`Could not assign rescuer: ${String(e)}`);
    }
  },

  async rejectRescueCase(params: {
    caseId: string;
    rescuerId: string;
    reason: string;
  }): Promise<AppResult<void>> {
    try {
      const now = new Date().toISOString();
      await supabase.from('rescue_assignments').insert({
        case_id: params.caseId,
        rescuer_id: params.rescuerId,
        status: 'rejected',
        notes: params.reason,
        responded_at: now,
      });

      const { error } = await supabase
        .from('rescue_cases')
        .update({
          rescuer_id: null,
          status: 'verified',
          rejection_reason: params.reason,
        })
        .eq('id', params.caseId)
        .eq('rescuer_id', params.rescuerId);

      if (error) return fail(`Could not reject case: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not reject case: ${String(e)}`);
    }
  },

  // ---------------------------------------------------------------------------
  // ANIMALS
  // ---------------------------------------------------------------------------
  async fetchAnimals(opts?: {
    shelterId?: string;
    adoptionOnly?: boolean;
  }): Promise<AppResult<AnimalModel[]>> {
    try {
      let query = supabase.from('animals').select('*');
      if (opts?.shelterId) query = query.eq('shelter_id', opts.shelterId);
      if (opts?.adoptionOnly) query = query.eq('is_available_for_adoption', true);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) return fail(`Failed to load animals: ${error.message}`);
      return ok((data ?? []).map((r) => mapAnimal(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load animals: ${String(e)}`);
    }
  },

  async upsertAnimal(animal: AnimalModel): Promise<AppResult<AnimalModel>> {
    try {
      const { data, error } = await supabase
        .from('animals')
        .upsert({
          id: animal.id,
          name: animal.name,
          species: animal.species,
          condition: animal.condition,
          breed: animal.breed ?? null,
          age: animal.age ?? null,
          gender: animal.gender ?? null,
          photos: animal.photos,
          description: animal.description ?? null,
          status: animal.status,
          health_status: animal.healthStatus,
          shelter_id: animal.shelterId ?? null,
          is_vaccinated: animal.isVaccinated,
          is_available_for_adoption: animal.isAvailableForAdoption,
          microchipped: animal.microchipped,
          neutered: animal.neutered,
          weight_kg: animal.weightKg ?? null,
          color: animal.color ?? null,
          ...(animal.intakeDate ? { intake_date: animal.intakeDate } : {}),
        })
        .select()
        .single();
      if (error) return fail(`Could not save animal: ${error.message}`);
      return ok(mapAnimal(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Could not save animal: ${String(e)}`);
    }
  },

  async updateAnimalHealthStatus(params: {
    animalId: string;
    healthStatus: string;
    lifecycleStatus?: string;
    isVaccinated?: boolean;
    isAvailableForAdoption?: boolean;
  }): Promise<AppResult<void>> {
    try {
      const payload: Record<string, unknown> = { health_status: params.healthStatus };
      if (params.lifecycleStatus !== undefined) payload.status = params.lifecycleStatus;
      if (params.isVaccinated !== undefined) payload.is_vaccinated = params.isVaccinated;
      if (params.isAvailableForAdoption !== undefined) {
        payload.is_available_for_adoption = params.isAvailableForAdoption;
      }
      const { error } = await supabase
        .from('animals')
        .update(payload)
        .eq('id', params.animalId);
      if (error) return fail(`Could not update animal health: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not update animal health: ${String(e)}`);
    }
  },

  // ---------------------------------------------------------------------------
  // MEDICAL RECORDS & VACCINATIONS
  // ---------------------------------------------------------------------------
  async fetchMedicalRecords(opts?: {
    animalId?: string;
    vetId?: string;
  }): Promise<AppResult<MedicalRecordModel[]>> {
    try {
      let query = supabase
        .from('medical_records')
        .select('*, users(name), animals(species)');
      if (opts?.animalId) query = query.eq('animal_id', opts.animalId);
      if (opts?.vetId) query = query.eq('vet_id', opts.vetId);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) return fail(`Failed to load medical records: ${error.message}`);
      return ok((data ?? []).map((r) => mapMedicalRecord(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load medical records: ${String(e)}`);
    }
  },

  async addMedicalRecord(params: {
    animalId: string;
    caseId?: string | null;
    vetId: string;
    examinationNotes: string;
    diagnosis: string;
    treatment: string;
    prescription?: string;
    healthStatus: string;
    followUpDate?: string | null;
    documentPaths: string[];
    temperatureC?: number | null;
    weightKg?: number | null;
  }): Promise<AppResult<MedicalRecordModel>> {
    try {
      const { data, error } = await supabase
        .from('medical_records')
        .insert({
          animal_id: params.animalId,
          case_id: params.caseId ?? null,
          vet_id: params.vetId,
          examination_notes: params.examinationNotes,
          diagnosis: params.diagnosis,
          treatment: params.treatment,
          prescription: params.prescription ?? null,
          health_status: params.healthStatus,
          follow_up_date: params.followUpDate ?? null,
          document_paths: params.documentPaths,
          temperature_c: params.temperatureC ?? null,
          weight_kg: params.weightKg ?? null,
        })
        .select('*, users(name), animals(species)')
        .single();
      if (error) return fail(`Could not save medical record: ${error.message}`);
      return ok(mapMedicalRecord(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Could not save medical record: ${String(e)}`);
    }
  },

  async fetchVaccinations(animalId: string): Promise<AppResult<VaccinationModel[]>> {
    try {
      const { data, error } = await supabase
        .from('vaccinations')
        .select('*')
        .eq('animal_id', animalId)
        .order('date_administered', { ascending: false });
      if (error) return fail(`Failed to load vaccinations: ${error.message}`);
      return ok((data ?? []).map((r) => mapVaccination(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load vaccinations: ${String(e)}`);
    }
  },

  async addVaccination(params: {
    animalId: string;
    administeredBy?: string;
    vaccineName: string;
    batchNumber?: string;
    notes?: string;
  }): Promise<AppResult<VaccinationModel>> {
    try {
      const { data, error } = await supabase
        .from('vaccinations')
        .insert({
          animal_id: params.animalId,
          administered_by: params.administeredBy ?? null,
          vaccine_name: params.vaccineName,
          batch_number: params.batchNumber ?? null,
          date_administered: new Date().toISOString().split('T')[0],
          notes: params.notes ?? null,
        })
        .select()
        .single();
      if (error) return fail(`Could not save vaccination: ${error.message}`);

      await supabase
        .from('animals')
        .update({ is_vaccinated: true })
        .eq('id', params.animalId);

      return ok(mapVaccination(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Could not save vaccination: ${String(e)}`);
    }
  },

  // ---------------------------------------------------------------------------
  // SHELTERS & ADOPTIONS
  // ---------------------------------------------------------------------------
  async fetchShelters(): Promise<AppResult<ShelterModel[]>> {
    try {
      const { data, error } = await supabase.from('shelters').select('*').order('name');
      if (error) return fail(`Failed to load shelters: ${error.message}`);
      return ok((data ?? []).map((r) => mapShelter(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load shelters: ${String(e)}`);
    }
  },

  async saveShelter(
    shelter: Omit<ShelterModel, 'isVerified'>,
    isUpdate: boolean,
  ): Promise<AppResult<ShelterModel>> {
    try {
      const payload = {
        owner_id: shelter.ownerId,
        name: shelter.name,
        description: shelter.description ?? null,
        address: shelter.address,
        city: shelter.city,
        phone: shelter.phone ?? null,
        email: shelter.email ?? null,
        latitude: shelter.latitude ?? null,
        longitude: shelter.longitude ?? null,
        total_capacity: shelter.totalCapacity,
        current_occupancy: shelter.currentOccupancy,
        image_url: shelter.imageUrl ?? null,
      };
      const query = isUpdate
        ? supabase.from('shelters').update(payload).eq('id', shelter.id)
        : supabase.from('shelters').insert(payload);
      const { data, error } = await query.select().single();
      if (error) return fail(`Could not save shelter profile: ${error.message}`);
      return ok(mapShelter(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Could not save shelter profile: ${String(e)}`);
    }
  },

  async fetchAdoptionApplications(opts?: {
    applicantId?: string;
    shelterId?: string;
  }): Promise<AppResult<AdoptionApplicationModel[]>> {
    try {
      let query = supabase
        .from('adoption_applications')
        .select(
          '*, animals(name, species), applicant:users!adoption_applications_applicant_id_fkey(name, phone, email)',
        );
      if (opts?.applicantId) query = query.eq('applicant_id', opts.applicantId);
      if (opts?.shelterId) query = query.eq('shelter_id', opts.shelterId);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) {
        let fb = supabase
          .from('adoption_applications')
          .select('*, animals(name, species)');
        if (opts?.applicantId) fb = fb.eq('applicant_id', opts.applicantId);
        if (opts?.shelterId) fb = fb.eq('shelter_id', opts.shelterId);
        const fbRes = await fb.order('created_at', { ascending: false });
        if (fbRes.error) return fail(`Failed to load applications: ${fbRes.error.message}`);
        return ok((fbRes.data ?? []).map((r) => mapAdoptionApplication(r as Record<string, unknown>)));
      }
      return ok((data ?? []).map((r) => mapAdoptionApplication(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load adoption applications: ${String(e)}`);
    }
  },

  async submitAdoptionApplication(params: {
    animalId: string;
    applicantId: string;
    shelterId?: string | null;
    applicantAddress: string;
    livingSituation: string;
    experience?: string;
    hasOtherPets: boolean;
    reasonForAdoption: string;
  }): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('adoption_applications').insert({
        animal_id: params.animalId,
        applicant_id: params.applicantId,
        shelter_id: params.shelterId ?? null,
        applicant_address: params.applicantAddress,
        living_situation: params.livingSituation,
        experience: params.experience ?? null,
        has_other_pets: params.hasOtherPets,
        reason_for_adoption: params.reasonForAdoption,
      });
      if (error) return fail(`Could not submit adoption application: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not submit adoption application: ${String(e)}`);
    }
  },

  async reviewAdoptionApplication(params: {
    applicationId: string;
    animalId: string;
    decision: 'approved' | 'rejected';
    reviewedBy: string;
    notes?: string;
  }): Promise<AppResult<void>> {
    try {
      const rpcRes = await supabase.rpc('review_adoption_decision', {
        p_application_id: params.applicationId,
        p_decision: params.decision,
        p_notes: params.notes ?? null,
      });
      if (!rpcRes.error) return ok();
      if (rpcRes.error.code !== 'PGRST202') {
        return fail(`Could not update application: ${rpcRes.error.message}`);
      }

      const { error } = await supabase
        .from('adoption_applications')
        .update({
          status: params.decision,
          review_notes: params.notes ?? null,
          reviewed_by: params.reviewedBy,
        })
        .eq('id', params.applicationId);
      if (error) return fail(`Could not update application: ${error.message}`);

      if (params.decision === 'approved') {
        await supabase
          .from('animals')
          .update({ status: 'Adopted', is_available_for_adoption: false })
          .eq('id', params.animalId);
      }
      return ok();
    } catch (e) {
      return fail(`Could not update application: ${String(e)}`);
    }
  },

  async requestAnimalTransfer(params: {
    animalId: string;
    fromShelterId?: string | null;
    toShelterId: string;
    requestedBy: string;
    reason: string;
  }): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('animal_transfers').insert({
        animal_id: params.animalId,
        from_shelter_id: params.fromShelterId ?? null,
        to_shelter_id: params.toShelterId,
        requested_by: params.requestedBy,
        reason: params.reason,
      });
      if (error) return fail(`Could not request transfer: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not request transfer: ${String(e)}`);
    }
  },

  async fetchAnimalTransfers(shelterUserId: string): Promise<
    AppResult<
      {
        id: string;
        animalId: string;
        fromShelterId?: string | null;
        toShelterId: string;
        status: string;
        reason?: string | null;
        createdAt: string;
        animalName?: string | null;
        animalSpecies?: string | null;
      }[]
    >
  > {
    try {
      const { data, error } = await supabase
        .from('animal_transfers')
        .select('*, animals(name, species)')
        .or(`to_shelter_id.eq.${shelterUserId},from_shelter_id.eq.${shelterUserId}`)
        .order('created_at', { ascending: false });
      if (error) return fail(`Failed to load transfers: ${error.message}`);
      const mapped = (data ?? []).map((row) => {
        const r = row as Record<string, unknown>;
        const animal = r.animals as Record<string, unknown> | null | undefined;
        return {
          id: String(r.id ?? ''),
          animalId: String(r.animal_id ?? ''),
          fromShelterId: (r.from_shelter_id as string) ?? null,
          toShelterId: String(r.to_shelter_id ?? ''),
          status: String(r.status ?? 'pending'),
          reason: (r.reason as string) ?? null,
          createdAt: String(r.created_at ?? ''),
          animalName: animal ? String(animal.name ?? 'Animal') : null,
          animalSpecies: animal ? String(animal.species ?? '') : null,
        };
      });
      return ok(mapped);
    } catch (e) {
      return fail(`Failed to load transfers: ${String(e)}`);
    }
  },

  async respondToAnimalTransfer(params: {
    transferId: string;
    animalId: string;
    toShelterId: string;
    decision: 'approved' | 'rejected';
  }): Promise<AppResult<void>> {
    try {
      const rpcRes = await supabase.rpc('respond_animal_transfer', {
        p_transfer_id: params.transferId,
        p_decision: params.decision,
      });
      if (!rpcRes.error) return ok();
      if (rpcRes.error.code !== 'PGRST202') {
        return fail(`Could not update transfer: ${rpcRes.error.message}`);
      }

      const { error } = await supabase
        .from('animal_transfers')
        .update({ status: params.decision })
        .eq('id', params.transferId);
      if (error) return fail(`Could not update transfer: ${error.message}`);

      if (params.decision === 'approved') {
        await supabase
          .from('animals')
          .update({ shelter_id: params.toShelterId, status: 'In Shelter' })
          .eq('id', params.animalId);
      }
      return ok();
    } catch (e) {
      return fail(`Could not update transfer: ${String(e)}`);
    }
  },

  async handOffCaseToShelter(params: {
    caseId: string;
    animalId: string;
    shelterUserId: string;
  }): Promise<AppResult<void>> {
    try {
      const rpcRes = await supabase.rpc('handoff_case_to_shelter', {
        p_case_id: params.caseId,
        p_shelter_user_id: params.shelterUserId,
      });
      if (!rpcRes.error) return ok();
      if (rpcRes.error.code !== 'PGRST202') {
        return fail(`Could not hand off to shelter: ${rpcRes.error.message}`);
      }

      const { error: caseErr } = await supabase
        .from('rescue_cases')
        .update({ shelter_id: params.shelterUserId })
        .eq('id', params.caseId);
      if (caseErr) return fail(`Could not assign shelter: ${caseErr.message}`);

      const { error: animalErr } = await supabase
        .from('animals')
        .update({
          shelter_id: params.shelterUserId,
          status: 'In Shelter',
          intake_date: new Date().toISOString(),
        })
        .eq('id', params.animalId);
      if (animalErr) return fail(`Could not transfer animal to shelter: ${animalErr.message}`);

      return ok();
    } catch (e) {
      return fail(`Could not hand off to shelter: ${String(e)}`);
    }
  },

  // ---------------------------------------------------------------------------
  // USERS (Admin & Directory)
  // ---------------------------------------------------------------------------
  async fetchUsers(role?: UserRole): Promise<AppResult<UserModel[]>> {
    try {
      let query = supabase.from('users').select('*');
      if (role) query = query.eq('role', role);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) return fail(`Failed to load users: ${error.message}`);
      return ok((data ?? []).map((r) => mapUser(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load users: ${String(e)}`);
    }
  },

  async adminUpdateUser(params: {
    userId: string;
    isVerified?: boolean;
    isActive?: boolean;
    role?: UserRole;
  }): Promise<AppResult<void>> {
    try {
      const payload: Record<string, unknown> = {};
      if (params.isVerified !== undefined) payload.is_verified = params.isVerified;
      if (params.isActive !== undefined) payload.is_active = params.isActive;
      if (params.role !== undefined) payload.role = params.role;
      const { error } = await supabase
        .from('users')
        .update(payload)
        .eq('id', params.userId);
      if (error) return fail(`Failed to update user: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Failed to update user: ${String(e)}`);
    }
  },

  async setAvailability(userId: string, isAvailable: boolean): Promise<AppResult<void>> {
    try {
      const { error } = await supabase
        .from('users')
        .update({ is_available: isAvailable })
        .eq('id', userId);
      if (error) return fail(`Could not update availability: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not update availability: ${String(e)}`);
    }
  },

  // ---------------------------------------------------------------------------
  // FEEDBACK, CHAT, AUDIT LOGS, DONATIONS, VOLUNTEERS
  // ---------------------------------------------------------------------------
  async submitFeedback(feedback: FeedbackModel): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('feedback').insert({
        case_id: feedback.caseId ?? null,
        user_id: feedback.userId,
        rescuer_id: feedback.rescuerId ?? null,
        rating: feedback.rating,
        comment: feedback.comment ?? null,
      });
      if (error) return fail(`Could not submit feedback: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not submit feedback: ${String(e)}`);
    }
  },

  async fetchMessages(caseId: string): Promise<AppResult<RescueMessageModel[]>> {
    try {
      const { data, error } = await supabase
        .from('rescue_messages')
        .select('*, users(name, role)')
        .eq('case_id', caseId)
        .order('created_at', { ascending: true });
      if (error) return fail(`Failed to load messages: ${error.message}`);
      return ok((data ?? []).map((r) => mapMessage(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load messages: ${String(e)}`);
    }
  },

  async sendMessage(params: {
    caseId: string;
    senderId: string;
    message: string;
  }): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('rescue_messages').insert({
        case_id: params.caseId,
        sender_id: params.senderId,
        message: params.message.trim(),
      });
      if (error) return fail(`Could not send message: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not send message: ${String(e)}`);
    }
  },

  async fetchAuditLogs(): Promise<AppResult<AuditLogModel[]>> {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*, users(name)')
        .order('created_at', { ascending: false })
        .limit(150);
      if (error) return fail(`Failed to load audit logs: ${error.message}`);
      return ok((data ?? []).map((r) => mapAuditLog(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load audit logs: ${String(e)}`);
    }
  },

  async createDonationPledge(params: {
    donorId?: string | null;
    donorName: string;
    amount: number;
    purpose: string;
    notes?: string;
  }): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('donations').insert({
        donor_id: params.donorId ?? null,
        donor_name: params.donorName,
        amount: params.amount,
        purpose: params.purpose,
        status: 'pledged',
        notes: params.notes ?? null,
      });
      if (error) return fail(`Could not record donation pledge: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not record donation pledge: ${String(e)}`);
    }
  },

  async fetchDonations(): Promise<AppResult<DonationModel[]>> {
    try {
      const { data, error } = await supabase
        .from('donations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return fail(`Failed to load donations: ${error.message}`);
      return ok((data ?? []).map((r) => mapDonation(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load donations: ${String(e)}`);
    }
  },

  async submitVolunteerApplication(params: {
    userId: string;
    availability: string;
    skills: string;
    experience?: string;
  }): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('volunteer_applications').insert({
        user_id: params.userId,
        availability: params.availability,
        skills: params.skills,
        experience: params.experience ?? null,
      });
      if (error) return fail(`Could not submit volunteer application: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not submit volunteer application: ${String(e)}`);
    }
  },
};

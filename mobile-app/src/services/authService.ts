import { AppConfig } from '../constants/config';
import { mapUser } from '../models/mappers';
import { UserModel, UserRole } from '../models/types';
import { AppResult, fail, ok } from '../types/result';
import { friendlyAuthError } from '../utils/validators';
import { supabase } from './supabase';

export const AuthService = {
  async signIn(email: string, password: string): Promise<AppResult<UserModel>> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return fail(friendlyAuthError(error.message));
      }
      if (!data.session || !data.user) {
        return fail('Unable to start a session. Please verify your email and try again.');
      }
      return await AuthService.fetchProfile(data.user.id);
    } catch (e) {
      return fail(`Login failed: ${String(e)}`);
    }
  },

  async signUp(params: {
    name: string;
    email: string;
    phone: string;
    city: string;
    password: string;
    role: UserRole;
    specialization?: string;
    licenseNumber?: string;
  }): Promise<AppResult<{ needsEmailVerification: boolean }>> {
    if (params.role === 'admin') {
      return fail('Administrator accounts cannot be self-registered.');
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          emailRedirectTo: AppConfig.authRedirectUrl,
          data: {
            name: params.name.trim(),
            phone: params.phone.trim(),
            city: params.city.trim(),
            role: params.role,
            ...(params.specialization?.trim()
              ? { specialization: params.specialization.trim() }
              : {}),
            ...(params.licenseNumber?.trim()
              ? { license_number: params.licenseNumber.trim() }
              : {}),
          },
        },
      });

      if (error) {
        return fail(friendlyAuthError(error.message));
      }
      if (!data.user) {
        return fail('Registration failed. Please try again.');
      }
      return ok({ needsEmailVerification: !data.session });
    } catch (e) {
      return fail(`Registration failed: ${String(e)}`);
    }
  },

  async fetchProfile(userId: string): Promise<AppResult<UserModel>> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        return fail(`Database error loading profile: ${error.message}`);
      }
      if (!data) {
        return fail('Your user profile could not be found. Please contact support.');
      }
      return ok(mapUser(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Failed to load user profile: ${String(e)}`);
    }
  },

  async updateProfile(updated: UserModel): Promise<AppResult<UserModel>> {
    try {
      const { data, error } = await supabase
        .from('users')
        .update({
          name: updated.name,
          phone: updated.phone,
          city: updated.city,
          profile_image: updated.profileImage ?? null,
          specialization: updated.specialization ?? null,
          license_number: updated.licenseNumber ?? null,
          bio: updated.bio ?? null,
          latitude: updated.latitude ?? null,
          longitude: updated.longitude ?? null,
        })
        .eq('id', updated.id)
        .select()
        .single();

      if (error) {
        return fail(`Could not update profile: ${error.message}`);
      }
      return ok(mapUser(data as Record<string, unknown>));
    } catch (e) {
      return fail(`Could not update profile: ${String(e)}`);
    }
  },

  async sendPasswordResetEmail(email: string): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: AppConfig.authRedirectUrl,
      });
      if (error) return fail(friendlyAuthError(error.message));
      return ok();
    } catch (e) {
      return fail(`Could not send reset link: ${String(e)}`);
    }
  },

  async updatePassword(newPassword: string): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return fail(friendlyAuthError(error.message));
      return ok();
    } catch (e) {
      return fail(`Could not update password: ${String(e)}`);
    }
  },

  async resendVerificationEmail(email: string): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: AppConfig.authRedirectUrl },
      });
      if (error) return fail(friendlyAuthError(error.message));
      return ok();
    } catch (e) {
      return fail(`Could not resend verification email: ${String(e)}`);
    }
  },

  async signOut(): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) return fail(error.message);
      return ok();
    } catch (e) {
      return fail(`Sign out failed: ${String(e)}`);
    }
  },
};

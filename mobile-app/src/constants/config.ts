/**
 * Centralized runtime configuration.
 * Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env for custom environments.
 * SECURITY: Never put a Supabase service_role key inside the mobile app!
 */
export const AppConfig = {
  appName: 'Save the Paws',
  appTagline: 'Every Paw Deserves a Second Chance',
  supabaseUrl:
    process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://yievwdyxkklybtheicsc.supabase.co',
  supabasePublishableKey:
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    'sb_publishable_5EcwO_QrQ4w8qZ1LrJ_8nQ_KZVIvc6Z',
  authRedirectUrl: 'savethepaws://auth-callback',

  // Storage buckets
  rescueMediaBucket: 'rescue-media',
  animalPhotosBucket: 'animal-photos',
  avatarsBucket: 'avatars',
  medicalDocsBucket: 'medical-docs',

  // File size validation limits (bytes)
  maxImageSizeBytes: 10 * 1024 * 1024, // 10 MB
  maxVideoSizeBytes: 25 * 1024 * 1024, // 25 MB
  maxDocumentSizeBytes: 15 * 1024 * 1024, // 15 MB
  maxAvatarSizeBytes: 5 * 1024 * 1024, // 5 MB

  // Allowed extensions
  allowedImageExtensions: ['jpg', 'jpeg', 'png', 'webp'],
  allowedVideoExtensions: ['mp4', 'mov'],
  allowedDocExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
} as const;

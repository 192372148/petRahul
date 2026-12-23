export const AppConstants = {
  animalCategories: ['Dog', 'Cat', 'Bird', 'Cow', 'Puppy', 'Kitten', 'Other'] as const,
  animalConditions: [
    'Injured',
    'Bleeding',
    'Sick',
    'Abandoned',
    'Trapped',
    'Stray',
    'Dehydrated',
    'Other',
  ] as const,
  animalHealthStatuses: [
    'critical',
    'under_treatment',
    'recovering',
    'healthy',
    'deceased',
  ] as const,
  animalLifecycleStatuses: [
    'Reported',
    'Rescued',
    'Medical Treatment',
    'Recovering',
    'Available for Adoption',
    'Adopted',
  ] as const,
  shelterGenders: ['Male', 'Female', 'Unknown'] as const,
  donationPurposes: [
    'general_rescue',
    'emergency_medical',
    'food_and_shelter',
    'vaccinations',
  ] as const,
};

export function shortId(id: string, length = 8): string {
  if (id.length <= length) return id.toUpperCase();
  return id.slice(0, length).toUpperCase();
}

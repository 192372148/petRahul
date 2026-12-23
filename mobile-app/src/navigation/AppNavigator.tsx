import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppColors } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { AnimalModel, RescueCaseModel, UserRole } from '../models/types';

import { SplashScreen } from '../screens/SplashScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { CitizenDashboard } from '../screens/CitizenDashboard';
import { RescuerDashboard } from '../screens/RescuerDashboard';
import { VeterinarianDashboard } from '../screens/VeterinarianDashboard';
import { ShelterDashboard } from '../screens/ShelterDashboard';
import { AdminDashboard } from '../screens/AdminDashboard';
import { ReportWizardScreen } from '../screens/ReportWizardScreen';
import { CaseDetailsScreen } from '../screens/CaseDetailsScreen';
import { RescueChatScreen } from '../screens/RescueChatScreen';
import { MedicalExamScreen } from '../screens/MedicalExamScreen';
import { ShelterAnimalFormScreen } from '../screens/ShelterAnimalFormScreen';
import { AdoptPetsScreen } from '../screens/AdoptPetsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { NearbyFacilitiesScreen } from '../screens/NearbyFacilitiesScreen';
import { EmergencyChecklistScreen } from '../screens/EmergencyChecklistScreen';
import { HelpSupportScreen } from '../screens/HelpSupportScreen';
import { DonateScreen } from '../screens/DonateScreen';

export type RootStackParamList = {
  Splash: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: undefined;
  CitizenDashboard: undefined;
  RescuerDashboard: undefined;
  VeterinarianDashboard: undefined;
  ShelterDashboard: undefined;
  AdminDashboard: undefined;
  Profile: undefined;
  ReportWizard: undefined;
  CaseDetails: { rescueCase: RescueCaseModel };
  RescueChat: { rescueCase: RescueCaseModel };
  MedicalExam: { rescueCase: RescueCaseModel };
  ShelterAnimalForm: { existingAnimal?: AnimalModel };
  AdoptPets: undefined;
  Notifications: undefined;
  NearbyFacilities: undefined;
  EmergencyChecklist: undefined;
  HelpSupport: undefined;
  Donate: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function dashboardForRole(role: UserRole): keyof RootStackParamList {
  switch (role) {
    case 'rescuer':
      return 'RescuerDashboard';
    case 'veterinarian':
      return 'VeterinarianDashboard';
    case 'shelter':
      return 'ShelterDashboard';
    case 'admin':
      return 'AdminDashboard';
    case 'citizen':
    default:
      return 'CitizenDashboard';
  }
}

export const AppNavigator: React.FC = () => {
  const { currentUser, isInitialized, isRecoveringPassword } = useAppState();

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: AppColors.surface },
          headerTintColor: AppColors.onSurface,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: AppColors.background },
        }}
      >
        {!isInitialized ? (
          <Stack.Screen
            name="Splash"
            component={SplashScreen}
            options={{ headerShown: false }}
          />
        ) : isRecoveringPassword ? (
          <Stack.Screen
            name="ResetPassword"
            component={ResetPasswordScreen}
            options={{ title: 'Set New Password' }}
          />
        ) : !currentUser ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create Account' }} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Forgot Password' }} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Set New Password' }} />
          </>
        ) : (
          <>
            {currentUser.role === 'citizen' ? (
              <Stack.Screen name="CitizenDashboard" component={CitizenDashboard} options={{ headerShown: false }} />
            ) : null}
            {currentUser.role === 'rescuer' ? (
              <Stack.Screen name="RescuerDashboard" component={RescuerDashboard} options={{ headerShown: false }} />
            ) : null}
            {currentUser.role === 'veterinarian' ? (
              <Stack.Screen name="VeterinarianDashboard" component={VeterinarianDashboard} options={{ headerShown: false }} />
            ) : null}
            {currentUser.role === 'shelter' ? (
              <Stack.Screen name="ShelterDashboard" component={ShelterDashboard} options={{ headerShown: false }} />
            ) : null}
            {currentUser.role === 'admin' ? (
              <>
                <Stack.Screen name="AdminDashboard" component={AdminDashboard} options={{ headerShown: false }} />
                <Stack.Screen name="CitizenDashboard" component={CitizenDashboard} options={{ headerShown: false }} />
                <Stack.Screen name="RescuerDashboard" component={RescuerDashboard} options={{ headerShown: false }} />
                <Stack.Screen name="VeterinarianDashboard" component={VeterinarianDashboard} options={{ headerShown: false }} />
                <Stack.Screen name="ShelterDashboard" component={ShelterDashboard} options={{ headerShown: false }} />
              </>
            ) : null}

            <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'My Account' }} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Change Password' }} />
            <Stack.Screen name="ReportWizard" component={ReportWizardScreen} options={{ title: 'Report an Animal' }} />
            <Stack.Screen name="CaseDetails" component={CaseDetailsScreen} options={{ title: 'Case Details' }} />
            <Stack.Screen name="RescueChat" component={RescueChatScreen} options={{ title: 'Case Chat' }} />
            <Stack.Screen name="AdoptPets" component={AdoptPetsScreen} options={{ title: 'Adopt a Pet' }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
            <Stack.Screen name="NearbyFacilities" component={NearbyFacilitiesScreen} options={{ title: 'Shelters & Vets' }} />
            <Stack.Screen name="EmergencyChecklist" component={EmergencyChecklistScreen} options={{ title: 'Emergency Checklist' }} />
            <Stack.Screen name="HelpSupport" component={HelpSupportScreen} options={{ title: 'Help & Support' }} />
            <Stack.Screen name="Donate" component={DonateScreen} options={{ title: 'Donate to Rescue' }} />

            {(currentUser.role === 'veterinarian' || currentUser.role === 'admin') ? (
              <Stack.Screen name="MedicalExam" component={MedicalExamScreen} options={{ title: 'Medical Examination' }} />
            ) : null}
            {(currentUser.role === 'shelter' || currentUser.role === 'admin') ? (
              <Stack.Screen name="ShelterAnimalForm" component={ShelterAnimalFormScreen} options={{ title: 'Animal Profile' }} />
            ) : null}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

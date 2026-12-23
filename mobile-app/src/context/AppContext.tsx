import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import {
  isCaseActive,
  NotificationModel,
  RescueCaseModel,
  RescueStatus,
  RESCUE_STATUS_LABELS,
  UserModel,
  UserRole,
} from '../models/types';
import { AuthService } from '../services/authService';
import { DatabaseService } from '../services/databaseService';
import { LocationResult, LocationService } from '../services/locationService';
import { NotificationService } from '../services/notificationService';
import { supabase } from '../services/supabase';
import { AppResult, fail, ok } from '../types/result';
import { shortId } from '../constants/appConstants';

interface AppContextValue {
  currentUser: UserModel | null;
  allCases: RescueCaseModel[];
  activeCases: RescueCaseModel[];
  completedCases: RescueCaseModel[];
  notifications: NotificationModel[];
  unreadNotificationCount: number;
  currentLocation: LocationResult | null;
  isInitialized: boolean;
  isLoading: boolean;
  isRecoveringPassword: boolean;
  errorMessage: string | null;

  signIn: (email: string, password: string) => Promise<AppResult<UserModel>>;
  register: (params: {
    name: string;
    email: string;
    phone: string;
    city: string;
    password: string;
    role: UserRole;
    specialization?: string;
    licenseNumber?: string;
  }) => Promise<AppResult<{ needsEmailVerification: boolean }>>;
  fetchCurrentUser: () => Promise<AppResult<UserModel>>;
  updateProfile: (updated: UserModel) => Promise<AppResult<UserModel>>;
  clearPasswordRecoveryFlag: () => void;
  logout: () => Promise<void>;

  refreshCases: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshDeviceLocation: () => Promise<AppResult<LocationResult>>;

  addRescueCase: (newCase: RescueCaseModel) => Promise<AppResult<RescueCaseModel>>;
  updateCaseStatus: (params: {
    caseId: string;
    newStatus: RescueStatus;
    rescueNotes?: string;
    rescueProofUrls?: string[];
    cancelledReason?: string;
    rejectionReason?: string;
    vetId?: string;
    shelterId?: string;
    notifyUserId?: string | null;
    notifyMessage?: string;
  }) => Promise<AppResult<void>>;
  assignRescuer: (params: {
    caseId: string;
    rescuerId: string;
    autoAccept?: boolean;
    reporterId?: string;
  }) => Promise<AppResult<void>>;
  rejectRescueCase: (caseId: string, reason: string) => Promise<AppResult<void>>;
  toggleAvailability: () => Promise<AppResult<void>>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserModel | null>(null);
  const [allCases, setAllCases] = useState<RescueCaseModel[]>([]);
  const [notifications, setNotifications] = useState<NotificationModel[]>([]);
  const [currentLocation, setCurrentLocation] = useState<LocationResult | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const casesChannelRef = useRef<RealtimeChannel | null>(null);
  const notifChannelRef = useRef<RealtimeChannel | null>(null);
  const currentUserRef = useRef<UserModel | null>(null);
  currentUserRef.current = currentUser;

  const clearUserData = useCallback(() => {
    casesChannelRef.current?.unsubscribe();
    casesChannelRef.current = null;
    notifChannelRef.current?.unsubscribe();
    notifChannelRef.current = null;
    setCurrentUser(null);
    setAllCases([]);
    setNotifications([]);
    setErrorMessage(null);
    setIsRecoveringPassword(false);
  }, []);

  const refreshCases = useCallback(async () => {
    const res = await DatabaseService.fetchRescueCases();
    if (res.isSuccess && res.data) {
      setAllCases(res.data);
      setErrorMessage(null);
    } else if (res.error) {
      setErrorMessage(res.error);
    }
  }, []);

  const refreshNotificationsForUser = useCallback(async (userId: string) => {
    const res = await NotificationService.fetchNotifications(userId);
    if (res.isSuccess && res.data) {
      setNotifications(res.data);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!currentUser) return;
    await refreshNotificationsForUser(currentUser.id);
  }, [currentUser, refreshNotificationsForUser]);

  const setupRealtime = useCallback(
    (userId: string) => {
      casesChannelRef.current?.unsubscribe();
      casesChannelRef.current = supabase
        .channel(`public:rescue_cases:${userId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'rescue_cases' },
          () => {
            refreshCases();
          },
        )
        .subscribe();

      notifChannelRef.current?.unsubscribe();
      notifChannelRef.current = supabase
        .channel(`public:notifications:${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          () => {
            refreshNotificationsForUser(userId);
          },
        )
        .subscribe();
    },
    [refreshCases, refreshNotificationsForUser],
  );

  const fetchCurrentUser = useCallback(async (): Promise<AppResult<UserModel>> => {
    const { data: sessionData } = await supabase.auth.getUser();
    const authUser = sessionData.user;
    if (!authUser) {
      clearUserData();
      return fail('Not signed in.');
    }

    setIsLoading(true);
    setErrorMessage(null);

    const profileRes = await AuthService.fetchProfile(authUser.id);
    if (profileRes.isFailure || !profileRes.data) {
      setIsLoading(false);
      setErrorMessage(profileRes.error ?? 'Failed to load profile.');
      return fail(profileRes.error ?? 'Failed to load profile.');
    }

    setCurrentUser(profileRes.data);
    await Promise.all([
      refreshCases(),
      refreshNotificationsForUser(profileRes.data.id),
    ]);
    setupRealtime(profileRes.data.id);
    setIsLoading(false);
    return ok(profileRes.data);
  }, [clearUserData, refreshCases, refreshNotificationsForUser, setupRealtime]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user && mounted) {
          await fetchCurrentUser();
        }
      } catch (err) {
        if (mounted) {
          setErrorMessage(err instanceof Error ? err.message : 'Session initialization failed.');
        }
      } finally {
        if (mounted) setIsInitialized(true);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveringPassword(true);
      } else if (event === 'SIGNED_OUT') {
        clearUserData();
      } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.user) {
        if (!currentUserRef.current) {
          await fetchCurrentUser();
        }
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
      casesChannelRef.current?.unsubscribe();
      notifChannelRef.current?.unsubscribe();
    };
  }, [clearUserData, fetchCurrentUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AppResult<UserModel>> => {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await AuthService.signIn(email, password);
      if (res.isFailure || !res.data) {
        setIsLoading(false);
        setErrorMessage(res.error ?? 'Login failed.');
        return fail(res.error ?? 'Login failed.');
      }
      setCurrentUser(res.data);
      await Promise.all([
        refreshCases(),
        refreshNotificationsForUser(res.data.id),
      ]);
      setupRealtime(res.data.id);
      setIsLoading(false);
      return ok(res.data);
    },
    [refreshCases, refreshNotificationsForUser, setupRealtime],
  );

  const register = useCallback(
    async (params: {
      name: string;
      email: string;
      phone: string;
      city: string;
      password: string;
      role: UserRole;
      specialization?: string;
      licenseNumber?: string;
    }) => {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await AuthService.signUp(params);
      setIsLoading(false);
      if (res.isFailure) setErrorMessage(res.error ?? 'Registration failed.');
      return res;
    },
    [],
  );

  const updateProfile = useCallback(async (updated: UserModel) => {
    const res = await AuthService.updateProfile(updated);
    if (res.isSuccess && res.data) {
      setCurrentUser(res.data);
    }
    return res;
  }, []);

  const logout = useCallback(async () => {
    await AuthService.signOut();
    clearUserData();
  }, [clearUserData]);

  const refreshDeviceLocation = useCallback(async () => {
    const res = await LocationService.getCurrentLocation();
    if (res.isSuccess && res.data) {
      setCurrentLocation(res.data);
    }
    return res;
  }, []);

  const addRescueCase = useCallback(async (newCase: RescueCaseModel) => {
    const res = await DatabaseService.createRescueCase(newCase);
    if (res.isSuccess && res.data) {
      setAllCases((prev) => [res.data!, ...prev]);
    }
    return res;
  }, []);

  const updateCaseStatus = useCallback(
    async (params: {
      caseId: string;
      newStatus: RescueStatus;
      rescueNotes?: string;
      rescueProofUrls?: string[];
      cancelledReason?: string;
      rejectionReason?: string;
      vetId?: string;
      shelterId?: string;
      notifyUserId?: string | null;
      notifyMessage?: string;
    }) => {
      const res = await DatabaseService.updateCaseStatus(params);
      if (res.isSuccess) {
        if (params.notifyUserId) {
          await NotificationService.createNotification({
            userId: params.notifyUserId,
            title: `Rescue Status: ${RESCUE_STATUS_LABELS[params.newStatus]}`,
            body:
              params.notifyMessage ??
              `Your rescue case has been updated to ${RESCUE_STATUS_LABELS[params.newStatus]}.`,
            type: 'status_update',
            relatedCaseId: params.caseId,
          });
        }
        await refreshCases();
      }
      return res;
    },
    [refreshCases],
  );

  const assignRescuer = useCallback(
    async (params: {
      caseId: string;
      rescuerId: string;
      autoAccept?: boolean;
      reporterId?: string;
    }) => {
      const res = await DatabaseService.assignRescuer({
        caseId: params.caseId,
        rescuerId: params.rescuerId,
        assignedBy: currentUser?.id,
        autoAccept: params.autoAccept,
      });
      if (res.isSuccess) {
        await NotificationService.createNotification({
          userId: params.rescuerId,
          title: params.autoAccept ? 'Mission Accepted' : 'New Rescue Assigned',
          body: `You are assigned to rescue case #${shortId(params.caseId)}.`,
          type: 'assignment',
          relatedCaseId: params.caseId,
        });
        if (params.reporterId) {
          await NotificationService.createNotification({
            userId: params.reporterId,
            title: params.autoAccept ? 'Rescuer On The Way' : 'Rescuer Assigned',
            body: 'A rescuer has been assigned to help the animal you reported.',
            type: 'status_update',
            relatedCaseId: params.caseId,
          });
        }
        await refreshCases();
      }
      return res;
    },
    [currentUser?.id, refreshCases],
  );

  const rejectRescueCase = useCallback(
    async (caseId: string, reason: string) => {
      if (!currentUser) return fail('Not signed in.');
      const res = await DatabaseService.rejectRescueCase({
        caseId,
        rescuerId: currentUser.id,
        reason,
      });
      if (res.isSuccess) await refreshCases();
      return res;
    },
    [currentUser, refreshCases],
  );

  const toggleAvailability = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'rescuer') {
      return fail('Only rescuers can change availability.');
    }
    const next = !currentUser.isAvailable;
    const res = await DatabaseService.setAvailability(currentUser.id, next);
    if (res.isSuccess) {
      setCurrentUser({ ...currentUser, isAvailable: next });
    }
    return res;
  }, [currentUser]);

  const markNotificationRead = useCallback(
    async (id: string) => {
      const res = await NotificationService.markAsRead(id);
      if (res.isSuccess) await refreshNotifications();
    },
    [refreshNotifications],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!currentUser) return;
    const res = await NotificationService.markAllAsRead(currentUser.id);
    if (res.isSuccess) await refreshNotifications();
  }, [currentUser, refreshNotifications]);

  const activeCases = useMemo(
    () => allCases.filter((c) => isCaseActive(c.status)),
    [allCases],
  );
  const completedCases = useMemo(
    () => allCases.filter((c) => c.status === 'completed'),
    [allCases],
  );
  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const value: AppContextValue = {
    currentUser,
    allCases,
    activeCases,
    completedCases,
    notifications,
    unreadNotificationCount,
    currentLocation,
    isInitialized,
    isLoading,
    isRecoveringPassword,
    errorMessage,
    signIn,
    register,
    fetchCurrentUser,
    updateProfile,
    clearPasswordRecoveryFlag: () => setIsRecoveringPassword(false),
    logout,
    refreshCases,
    refreshNotifications,
    refreshDeviceLocation,
    addRescueCase,
    updateCaseStatus,
    assignRescuer,
    rejectRescueCase,
    toggleAvailability,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppState(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used inside AppProvider');
  return ctx;
}

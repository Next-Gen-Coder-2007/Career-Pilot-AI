import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import type { ProfileRow } from '@/types/database';
import type { UserSkill } from '@/types/api';
import {
  ensureUserProfileInitialized,
  fetchUserProfileAndSkills,
} from '@/services/profile.service';
import { signOutUser } from '@/services/auth.service';
import { notify } from '@/lib/feedback';

interface AuthContextValue {
  user: User | null;
  profile: ProfileRow | null;
  remoteSkills: UserSkill[];
  isLoading: boolean;
  isConfigured: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [remoteSkills, setRemoteSkills] = useState<UserSkill[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);

  const loadProfile = useCallback(async (firebaseUser: User) => {
    await ensureUserProfileInitialized(
      firebaseUser.uid,
      firebaseUser.email,
      firebaseUser.displayName ?? ''
    );
    const res = await fetchUserProfileAndSkills(firebaseUser.uid);
    if (res.success && res.data) {
      setProfile(res.data.profile);
      setRemoteSkills(res.data.skills);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await loadProfile(user);
  }, [user, loadProfile]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setIsLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await loadProfile(nextUser);
      } else {
        setProfile(null);
        setRemoteSkills([]);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    const res = await signOutUser();
    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }
    setUser(null);
    setProfile(null);
    setRemoteSkills([]);
    notify.success('Signed out');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        remoteSkills,
        isLoading,
        isConfigured: isFirebaseConfigured,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth, db } from '../config/firebase';
import { DEFAULT_BACKEND_URL, TRIAL_DURATION_MS } from '../config/constants';
import { UserProfile } from '../types';
import {
  initNotifications,
  showAnnouncementNotification,
} from '../services/notificationService';

export interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  targetUid: string;
  createdAt: number;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isExpired: boolean;
  isBanned: boolean;
  daysRemaining: number;
  backendUrl: string;
  latestAnnouncement: AnnouncementItem | null;
  dismissAnnouncement: () => void;
  setBackendUrl: (url: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  updateCustomName: (name: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BACKEND_URL_KEY = '@storm_music_backend_url';
const CACHED_PROFILE_KEY = '@storm_music_cached_profile';
const SEEN_ANNOUNCEMENTS_KEY = '@storm_seen_announcements';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendUrl, setBackendUrlState] = useState(DEFAULT_BACKEND_URL);
  const [latestAnnouncement, setLatestAnnouncement] =
    useState<AnnouncementItem | null>(null);

  useEffect(() => {
    initNotifications();
    AsyncStorage.getItem(BACKEND_URL_KEY).then((saved) => {
      if (saved) setBackendUrlState(saved);
    });
    // Load cached profile immediately so offline users stay logged in
    AsyncStorage.getItem(CACHED_PROFILE_KEY).then((raw) => {
      if (raw) {
        try {
          setProfile(JSON.parse(raw));
          setLoading(false);
        } catch {
          // ignore
        }
      }
    });
  }, []);

  const persistProfile = async (p: UserProfile | null) => {
    setProfile(p);
    if (p) {
      await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(p));
    } else {
      await AsyncStorage.removeItem(CACHED_PROFILE_KEY);
    }
  };

  const setBackendUrl = async (url: string) => {
    const clean = url.trim().replace(/\/+$/, '');
    setBackendUrlState(clean || DEFAULT_BACKEND_URL);
    await AsyncStorage.setItem(BACKEND_URL_KEY, clean || DEFAULT_BACKEND_URL);
  };

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubAnnouncements: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubAnnouncements) {
        unsubAnnouncements();
        unsubAnnouncements = null;
      }

      if (!firebaseUser) {
        // Only clear cached profile if user explicitly signed out
        const cached = await AsyncStorage.getItem(CACHED_PROFILE_KEY);
        if (!cached) {
          setProfile(null);
        }
        setLoading(false);
        return;
      }

      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const now = Date.now();
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || 'Storm Listener',
            createdAt: now,
            expiresAt: now + TRIAL_DURATION_MS,
            isBlocked: false,
            lastActiveAt: now,
          };
          await setDoc(userRef, newProfile);
          await persistProfile(newProfile);
        }
      } catch (e) {
        console.warn('Offline or profile bootstrap warning:', e);
      }

      unsubProfile = onSnapshot(
        userRef,
        (docSnap) => {
          if (docSnap.exists()) {
            persistProfile(docSnap.data() as UserProfile);
          }
          setLoading(false);
        },
        (err) => {
          console.warn('Profile snapshot error (offline?):', err);
          setLoading(false);
        }
      );

      const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
      unsubAnnouncements = onSnapshot(
        q,
        async (snap) => {
          const relevant = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AnnouncementItem, 'id'>) }))
            .filter(
              (a) => a.targetUid === 'all' || a.targetUid === firebaseUser.uid
            );

          if (relevant.length === 0) return;
          const newest = relevant[0];

          const rawSeen = await AsyncStorage.getItem(SEEN_ANNOUNCEMENTS_KEY);
          const seenIds: string[] = rawSeen ? JSON.parse(rawSeen) : [];
          if (!seenIds.includes(newest.id)) {
            await showAnnouncementNotification(newest.title, newest.message);
            setLatestAnnouncement(newest);
            const updatedSeen = [newest.id, ...seenIds].slice(0, 50);
            await AsyncStorage.setItem(
              SEEN_ANNOUNCEMENTS_KEY,
              JSON.stringify(updatedSeen)
            );
          }
        },
        () => {}
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubAnnouncements) unsubAnnouncements();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const snap = await getDoc(doc(db, 'users', cred.user.uid));
    if (snap.exists()) {
      await persistProfile(snap.data() as UserProfile);
    }
  };

  const register = async (email: string, password: string, displayName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const now = Date.now();
    const newProfile: UserProfile = {
      uid: cred.user.uid,
      email: cred.user.email || email.trim(),
      displayName: displayName.trim() || 'Storm Listener',
      createdAt: now,
      expiresAt: now + TRIAL_DURATION_MS,
      isBlocked: false,
      lastActiveAt: now,
    };
    await setDoc(doc(db, 'users', cred.user.uid), newProfile);
    await persistProfile(newProfile);
  };

  const updateCustomName = async (name: string) => {
    const uid = user?.uid || profile?.uid;
    if (!uid) return;
    const clean = name.trim();
    if (!clean) return;
    if (profile) {
      await persistProfile({ ...profile, displayName: clean });
    }
    await updateDoc(doc(db, 'users', uid), { displayName: clean });
  };

  const logout = async () => {
    await persistProfile(null);
    await signOut(auth);
  };

  const dismissAnnouncement = () => setLatestAnnouncement(null);

  const now = Date.now();
  const isBanned = Boolean(profile?.isBlocked);
  const isExpired = profile ? isBanned || now > profile.expiresAt : false;
  const daysRemaining = profile
    ? Math.max(0, Math.ceil((profile.expiresAt - now) / (1000 * 60 * 60 * 24)))
    : 30;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isExpired,
        isBanned,
        daysRemaining,
        backendUrl,
        latestAnnouncement,
        dismissAnnouncement,
        setBackendUrl,
        login,
        register,
        updateCustomName,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

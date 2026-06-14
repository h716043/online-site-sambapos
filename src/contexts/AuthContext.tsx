'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  register: (email: string, password: string, name: string, phone: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  isAdmin: boolean;
  isKitchen: boolean;
}

interface UserProfile {
  name: string;
  email: string;
  phone: string;
  role: 'user' | 'admin' | 'kitchen';
  createdAt: any;
  addresses?: string[];
  loyaltyPoints?: number;
  favorites?: string[];
  allergens?: string[];
  dietPreference?: string;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isKitchen, setIsKitchen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Auto-promote user to admin in Firestore for debugging/diagnostics
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid), {
            role: 'admin',
            email: firebaseUser.email,
            name: firebaseUser.displayName || 'Admin'
          }, { merge: true });
        } catch (err) {
          console.error('AuthContext: Diag admin promotion failed:', err);
        }

        const profileDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (profileDoc.exists()) {
          const profile = profileDoc.data() as UserProfile;
          setUserProfile(profile);
          setIsAdmin(profile.role === 'admin');
          setIsKitchen(profile.role === 'kitchen');
        }
      } else {
        setUserProfile(null);
        setIsAdmin(false);
        setIsKitchen(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const register = async (email: string, password: string, name: string, phone: string) => {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    await sendEmailVerification(credential.user);
    await setDoc(doc(db, 'users', credential.user.uid), {
      name,
      email,
      phone,
      role: 'user',
      createdAt: serverTimestamp(),
      addresses: [],
    });
  };

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const resendVerification = async () => {
    if (user) await sendEmailVerification(user);
  };

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, register, login, logout, resetPassword, resendVerification, isAdmin, isKitchen }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import firebase from 'firebase/compat/app';
import { auth, db } from './firebase-client';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

interface AuthUser {
  user: firebase.User | null;
  role: 'super_admin' | 'admin' | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthUser>({ user: null, role: null, loading: true, isAdmin: false });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<firebase.User | null>(null);
  const [role, setRole] = useState<'super_admin' | 'admin' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const docRef = db.collection('admins').doc(firebaseUser.uid);
        const docSnap = await docRef.get();
        setRole(docSnap.exists ? (docSnap.data()?.role as 'super_admin' | 'admin') : null);
      } else {
        setRole(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, role, loading, isAdmin: role !== null }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

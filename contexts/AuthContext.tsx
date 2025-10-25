import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

type AuthContextType = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    accountType: 'admin' | 'family_member',
    familyName?: string,
    inviteCode?: string
  ) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        setSession(session);
        setUser(session?.user ?? null);
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    accountType: 'admin' | 'family_member',
    familyName?: string,
    inviteCode?: string
  ) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) throw error;

    if (data.user) {
      let familyId: string | null = null;

      if (accountType === 'admin') {
        const inviteCodeGenerated = await supabase.rpc('generate_invite_code');

        const { data: familyData, error: familyError } = await supabase
          .from('families')
          .insert({
            name: familyName,
            invite_code: inviteCodeGenerated.data,
            admin_id: data.user.id,
          })
          .select()
          .single();

        if (familyError) throw familyError;
        familyId = familyData.id;
      } else {
        const { data: familyData, error: familyError } = await supabase
          .from('families')
          .select('id')
          .eq('invite_code', inviteCode)
          .maybeSingle();

        if (familyError) throw familyError;
        if (!familyData) throw new Error('Invalid invite code');
        familyId = familyData.id;
      }

      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        email,
        full_name: fullName,
        family_id: familyId,
        is_admin: accountType === 'admin',
        account_type: accountType,
      });

      if (profileError) throw profileError;
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ session, user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

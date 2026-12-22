"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface AuthUserInfo {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
}

interface AuthContextValue {
  user: AuthUserInfo | null;
  isSignedIn: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isSignedIn: false,
  loading: false,
});

function toAuthUserInfo(
  u: {
    id?: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  } | null
): AuthUserInfo | null {
  if (!u || !u.id || !u.email) return null;
  const meta = u.user_metadata;
  const avatarUrl =
    typeof meta?.avatar_url === "string"
      ? meta.avatar_url
      : typeof meta?.picture === "string"
        ? meta.picture
        : null;
  const fullName =
    typeof meta?.full_name === "string"
      ? meta.full_name
      : typeof meta?.name === "string"
        ? meta.name
        : null;

  return {
    id: u.id,
    email: u.email,
    fullName,
    avatarUrl,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = createSupabaseBrowserClient();

      // Use getSession() locally first for instantaneous initial UI,
      // while server components & actions remain the source of truth via getUser().
      void supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        setUser(toAuthUserInfo(data.session?.user ?? null));
        setLoading(false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        setUser(toAuthUserInfo(session?.user ?? null));
        setLoading(false);
      });

      unsubscribe = () => subscription.unsubscribe();
    } catch {
      if (active) setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, isSignedIn: Boolean(user), loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

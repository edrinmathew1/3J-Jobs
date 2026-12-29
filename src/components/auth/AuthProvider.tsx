"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";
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
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isSignedIn: false,
  loading: false,
  refreshAuth: async () => {},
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
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      setUser(toAuthUserInfo(data.session?.user ?? null));
    } catch {
      // Ignore if browser client is unconfigured.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname?.startsWith("/admin")) {
      setLoading(false);
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = createSupabaseBrowserClient();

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
  }, [pathname]);

  // Re-sync local session state after public/candidate route transitions;
  // CRM handles staff sessions server-side so skip extra client checks under /admin.
  useEffect(() => {
    if (pathname?.startsWith("/admin")) {
      setLoading(false);
      return;
    }
    void refreshAuth();
  }, [pathname, refreshAuth]);

  return (
    <AuthContext.Provider
      value={{ user, isSignedIn: Boolean(user), loading, refreshAuth }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

import { createContext, useContext, ReactNode } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import type { TRPCClientErrorLike } from "@trpc/client";
import type { AppRouter } from "../../../server/routers";

// FIX #10: Types précis inférés depuis AppRouter au lieu de `any`
type AuthUser = NonNullable<Awaited<ReturnType<AppRouter["_def"]["procedures"]["auth"]["me"]["_def"]["_output_out"]>>>;

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  error: TRPCClientErrorLike<AppRouter> | null;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refresh: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();

  return (
    <AuthContext.Provider value={auth}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthContext must be used within AuthProvider");
  }
  return context;
}

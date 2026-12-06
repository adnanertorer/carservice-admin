import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { clearToken, getSession, setSession, type AuthTokens } from "./TokenService";
import { AuthContext } from "./AuthContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionId, setSessionId] = useState(() => getSession()?.sessionId);
  const queryClient = useQueryClient();

  useEffect(() => {
    const syncSession = () => {
      const nextSessionId = getSession()?.sessionId;
      if (nextSessionId !== sessionId) {
        queryClient.clear();
        window.location.reload();
      }
    };

    window.addEventListener("storage", syncSession);
    return () => window.removeEventListener("storage", syncSession);
  }, [sessionId, queryClient]);

  const login = (tokens: AuthTokens) => {
    queryClient.clear();
    setSessionId(setSession(tokens).sessionId);
  };

  const logout = () => {
    clearToken();
    queryClient.clear();
    setSessionId(undefined);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated: !!sessionId, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

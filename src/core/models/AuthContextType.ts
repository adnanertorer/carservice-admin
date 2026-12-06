import type { AuthTokens } from "../auth/TokenService";

export interface AuthContextType {
  isAuthenticated: boolean;
  login: (tokens: AuthTokens) => void;
  logout: () => void;
}

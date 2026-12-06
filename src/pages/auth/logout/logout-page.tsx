import api from "@/core/api/axios";
import { getSession } from "@/core/auth/TokenService";
import { useAuth } from "@/core/hooks/useAuth";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

export default function LogoutPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const sessionId = getSession()?.sessionId;

    async function handleLogout() {
      try {
        if (sessionId) await api.get("/user/logout");
      } finally {
        if (getSession()?.sessionId === sessionId) {
          logout();
          navigate("/login", { replace: true });
        }
      }
    }

    void handleLogout().catch(() => {});
  }, [logout, navigate]);

  return null;
}

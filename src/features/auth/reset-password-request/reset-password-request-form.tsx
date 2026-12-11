import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, getApiErrorMessage, tenantRequestConfig } from "@/core/api/axios";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { getLastTenantId, isTenantId, normalizeTenantId, rememberTenantId } from "@/core/auth/TokenService";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { TenantIdField } from "../components/tenant-id-field";

export function ResetPasswordRequestForm() {
  const [email, setEmail] = useState("");
  const [tenantId, setTenantId] = useState(getLastTenantId);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const tenant = normalizeTenantId(tenantId);
    if (!isTenantId(tenant)) {
      toast.error("Geçerli bir firma kimliği girin.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await authApi.post<ISingleResponse<boolean>>(
        "/user/reset-password-request",
        { email },
        tenantRequestConfig(tenant),
      );
      if (!data.succeeded || !data.data) {
        toast.error(data.message || "Parola sıfırlama isteği gönderilemedi.");
        return;
      }

      rememberTenantId(tenant);
      toast.success("Doğrulama kodu gönderildi. E-posta kutunuzu kontrol edin.");
      navigate("/reset-password");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Parola sıfırlama isteği gönderilemedi."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="grid w-full max-w-sm gap-4 px-4" onSubmit={handleSubmit}>
      <TenantIdField value={tenantId} onChange={setTenantId} />
      <div className="grid gap-2">
        <Label htmlFor="reset-email">E-posta</Label>
        <Input id="reset-email" type="email" value={email} required onChange={(e) => setEmail(e.target.value)} />
      </div>
      <Button type="submit" disabled={submitting}>Gönder</Button>
    </form>
  );
}

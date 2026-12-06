"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { authApi, getApiErrorMessage, tenantRequestConfig } from "@/core/api/axios";
import { getLastTenantId, isTenantId, normalizeTenantId, rememberTenantId } from "@/core/auth/TokenService";
import { TenantIdField } from "../components/tenant-id-field";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

export function ResetPasswordForm() {
  const [value, setValue] = useState("");
  const [tenantId, setTenantId] = useState(getLastTenantId);
  const [submitting, setSubmitting] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmedPassword, setConfirmedPassword] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const tenant = normalizeTenantId(tenantId);
    if (!isTenantId(tenant)) {
      toast.error("Geçerli bir firma kimliği girin.");
      return;
    }
    if (password !== confirmedPassword) {
      toast.error("Parolalar eşleşmiyor.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await authApi.post<ISingleResponse<boolean>>(
        "/user/approve-reset-password",
        { otpCode: value, newPassword: confirmedPassword },
        tenantRequestConfig(tenant),
      );
      if (!data.succeeded || !data.data) {
        toast.error(data.message || "Parola sıfırlanamadı.");
        return;
      }

      rememberTenantId(tenant);
      toast.success("Parolanız değiştirildi.");
      navigate("/login");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Parola sıfırlanamadı."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col space-y-4 max-w-sm mx-auto items-center" onSubmit={handleSubmit}>
        <TenantIdField value={tenantId} onChange={setTenantId} />

        <Label>Doğrulama Kodu</Label>
        <InputOTP
          maxLength={6}
          value={value}
          onChange={(value) => setValue(value)}
        >
          <InputOTPGroup>
            <InputOTPSlot index={0} />
            <InputOTPSlot index={1} />
            <InputOTPSlot index={2} />
            <InputOTPSlot index={3} />
            <InputOTPSlot index={4} />
            <InputOTPSlot index={5} />
          </InputOTPGroup>
        </InputOTP>
        
        <Label>Yeni Parola</Label>
        <Input type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Yeni parolanızı girin"
        />

        <Label>Parolayı Tekrar Girin</Label>
        <Input
          type="password"
          required
          value={confirmedPassword}
          onChange={(e) => setConfirmedPassword(e.target.value)}
          placeholder="Yeni parolanızı tekrar girin"
        />
        
        <Button type="submit" disabled={submitting || value.length !== 6}>Gönder</Button>
    </form>
  );
}

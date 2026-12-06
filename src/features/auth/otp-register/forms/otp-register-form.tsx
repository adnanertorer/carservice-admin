"use client";

import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { authApi, getApiErrorMessage, tenantRequestConfig } from "@/core/api/axios";
import { getLastTenantId, isTenantId, normalizeTenantId, rememberTenantId } from "@/core/auth/TokenService";
import { TenantIdField } from "../../components/tenant-id-field";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

export function OtpRegisterForm() {
  const [value, setValue] = useState("");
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
        "/user/approve-otpcode",
        { otpCode: value },
        tenantRequestConfig(tenant),
      );
      if (!data.succeeded || !data.data) {
        toast.error(data.message || "Doğrulama kodu onaylanamadı.");
        return;
      }

      rememberTenantId(tenant);
      toast.success("Doğrulama kodu onaylandı.");
      navigate("/login");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Doğrulama kodu onaylanamadı."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="grid w-full max-w-sm gap-4 px-4" onSubmit={handleSubmit}>
        <TenantIdField value={tenantId} onChange={setTenantId} />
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
        <Button type="submit" disabled={submitting || value.length !== 6}>Gönder</Button>
    </form>
  );
}

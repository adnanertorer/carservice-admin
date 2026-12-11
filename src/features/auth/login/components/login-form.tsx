import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/core/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { useFormManager } from "@/core/hooks/useFormManager";
import {
  isEmail,
  minLength,
  required,
} from "@/core/components/tools/validators";
import { toast } from "react-toastify";
import { useState } from "react";
import { authApi, getApiErrorMessage, tenantRequestConfig } from "@/core/api/axios";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { getLastTenantId, isTenantId, normalizeTenantId, type AuthTokens } from "@/core/auth/TokenService";
import { TenantIdField } from "../../components/tenant-id-field";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [tenantId, setTenantId] = useState(getLastTenantId);
  const [submitting, setSubmitting] = useState(false);

  const { setFieldValue, validate, getFieldErrors, form } = useFormManager(
    {
      email: "",
      password: "",
    },
    {
      email: [
        (val: string | number | boolean) => required()(String(val)),
        (val: string | number | boolean) => minLength(5)(String(val)),
        (val: string | number | boolean) => isEmail()(String(val)),
      ],
      password: [
        (val: string | number | boolean) => required()(String(val)),
        (val: string | number | boolean) => minLength(2)(String(val)),
      ],
    }
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const tenant = normalizeTenantId(tenantId);
    if (!isTenantId(tenant)) {
      toast.error("Geçerli bir firma kimliği girin.");
      return;
    }
    if (!validate()) return;

    setSubmitting(true);
    try {
      const { data } = await authApi.post<ISingleResponse<AuthTokens>>(
        "/user/login",
        { email: form.email, password: form.password },
        tenantRequestConfig(tenant),
      );
      const tokens = data.data;
      if (!data.succeeded || !tokens?.token || !tokens.refreshToken ||
          tokens.tenantId?.toLowerCase() !== tenant) {
        toast.error(data.message || "Giriş yapılamadı.");
        return;
      }

      login(tokens);
      toast.success("Giriş başarılı!");
      navigate("/main-reports", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Firma kimliğini, e-posta adresini ve parolanı kontrol et."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>FixyBear</CardTitle>
          <CardDescription>
            Firma kimliğin ve hesabınla giriş yap.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <div className="flex flex-col gap-6">
              <TenantIdField value={tenantId} onChange={setTenantId} />
              <div className="grid gap-3">
                <Label htmlFor="email">E-Posta</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="E-Posta adresinizi yazınız"
                  required
                  onChange={(e) =>
                    setFieldValue("email", e.currentTarget.value)
                  }
                  onError={() => {
                    return getFieldErrors("email");
                  }}
                />
              </div>
              <div className="grid gap-3">
                <div className="flex items-center">
                  <Label htmlFor="password">Parola</Label>
                </div>
                <Input
                  id="password"
                  type="password"
                  required
                  onChange={(e) =>
                    setFieldValue("password", e.currentTarget.value)
                  }
                />
              </div>
              <div className="flex flex-col gap-3">
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? "Giriş yapılıyor…" : "Giriş"}
                </Button>
              </div>
            </div>
            <div className="mt-4 text-center text-sm">
              Hesabınız yok mu?{" "}
              <a onClick={() => navigate("/register-company")} className="underline underline-offset-4">
                Hesap Oluştur
              </a>
            </div>
            <div className="mt-4 text-center text-sm">
              <a
                onClick={() => navigate("/reset-password-request")}
                className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
              >
                Parolanızı mı unuttunuz?
              </a>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

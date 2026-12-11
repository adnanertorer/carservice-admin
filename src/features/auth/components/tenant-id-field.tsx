import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TenantIdField({ value, onChange }: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();

  return (
    <div className="grid w-full gap-2">
      <Label htmlFor={id}>Firma kimliği</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        placeholder="Firmanıza ait tenant UUID"
        required
      />
    </div>
  );
}

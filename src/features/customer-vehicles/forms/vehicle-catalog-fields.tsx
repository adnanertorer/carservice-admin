import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import type { z } from "zod";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import api from "@/core/api/axios";
import type { customerVehicleSchema } from "../schemas/customer-vehicle-schema";

type Fields = z.infer<typeof customerVehicleSchema>;
type CatalogOption = { id: string; name: string };
type VehicleType = {
  code: string;
  name: string;
  displacementCc?: number | null;
  powerHp?: number | null;
  powerKw?: number | null;
  fuel?: string | null;
  transmission?: string | null;
  body?: string | null;
};

const staleTime = 60 * 60 * 1000;
const maxYear = new Date().getFullYear() + 1;
const format = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const fuelIds = new Map([["benzin", 1], ["dizel", 2], ["lpg", 3], ["elektrik", 4]]);

function optionId(options: CatalogOption[] | undefined, value: string) {
  const input = value.trim();
  return options?.find((item) => item.name.localeCompare(input, "tr", { sensitivity: "base" }) === 0)?.id;
}

function typeDetails(type: VehicleType) {
  return [
    type.displacementCc ? format.format(type.displacementCc) + " cm³" : null,
    type.powerHp ? format.format(type.powerHp) + " bg" : null,
    type.powerKw ? format.format(type.powerKw) + " kW" : null,
    type.fuel, type.transmission, type.body,
  ].filter(Boolean).join(" · ");
}

export function VehicleCatalogFields({ control, setValue }: { control: Control<Fields>; setValue: UseFormSetValue<Fields> }) {
  const [brand, model, selectedYear, engine, typeCode] = useWatch({
    control, name: ["brand", "model", "year", "engine", "veriApiTypeCode"],
  });
  const year = Number.isInteger(selectedYear) && selectedYear >= 1900 && selectedYear <= maxYear ? selectedYear : undefined;
  const brandListId = useId();
  const modelListId = useId();
  const brands = useQuery({
    queryKey: ["vehicle-catalog", "brands", year],
    queryFn: async ({ signal }) => (await api.get<CatalogOption[]>("/vehicle/catalog/brands", { params: { year }, signal })).data,
    enabled: !!year,
    staleTime,
    retry: false,
  });
  const brandId = optionId(brands.data, brand ?? "");
  const models = useQuery({
    queryKey: ["vehicle-catalog", "models", brandId, year],
    queryFn: async ({ signal }) => (await api.get<CatalogOption[]>("/vehicle/catalog/models", { params: { brand: brandId, year }, signal })).data,
    enabled: !!brandId,
    staleTime,
    retry: false,
  });
  const modelId = optionId(models.data, model ?? "");
  const types = useQuery({
    queryKey: ["vehicle-catalog", "types", brandId, modelId, year],
    queryFn: async ({ signal }) => (await api.get<VehicleType[]>("/vehicle/catalog/types", { params: { brand: brandId, model: modelId, year }, signal })).data,
    enabled: !!(brandId && modelId && year),
    staleTime,
    retry: false,
  });
  const selectedType = types.data?.find((type) => type.code === typeCode);
  const details = selectedType ? typeDetails(selectedType) : "";
  const hasCatalogError = brands.isError || models.isError || types.isError;

  function clearType() {
    if (!typeCode) return;
    setValue("veriApiTypeCode", "", { shouldDirty: true });
    setValue("engine", "", { shouldDirty: true });
  }

  return (
    <div className="space-y-3">
      <FormField control={control} name="year" render={({ field }) => (
        <FormItem>
          <FormLabel>Yıl</FormLabel>
          <FormControl>
            <Input {...field} type="number" min={1900} max={maxYear} placeholder="2013" value={field.value || ""}
              onChange={(event) => {
                const next = Number(event.currentTarget.value);
                if (next !== field.value) clearType();
                field.onChange(next);
              }} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )} />
      <FormField control={control} name="brand" render={({ field }) => (
        <FormItem>
          <FormLabel>Marka</FormLabel>
          <FormControl>
            <Input {...field} list={brandListId} autoComplete="off" onChange={(event) => {
              if (event.currentTarget.value !== field.value) clearType();
              field.onChange(event);
            }} />
          </FormControl>
          <datalist id={brandListId}>
            {brands.data?.map((item) => <option key={item.id} value={item.name} />)}
          </datalist>
          <FormMessage />
        </FormItem>
      )} />
      <FormField control={control} name="model" render={({ field }) => (
        <FormItem>
          <FormLabel>Model</FormLabel>
          <FormControl>
            <Input {...field} list={modelListId} autoComplete="off" onChange={(event) => {
              if (event.currentTarget.value !== field.value) clearType();
              field.onChange(event);
            }} />
          </FormControl>
          <datalist id={modelListId}>
            {models.data?.map((item) => <option key={item.id} value={item.name} />)}
          </datalist>
          <FormMessage />
        </FormItem>
      )} />
      {(!!types.data?.length || !!typeCode) && (
        <FormField control={control} name="veriApiTypeCode" render={({ field }) => (
          <FormItem>
            <FormLabel>Motor ve donanım tipi</FormLabel>
            <FormControl>
              <select {...field} value={field.value ?? ""} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                onChange={(event) => {
                  const type = types.data?.find((item) => item.code === event.currentTarget.value);
                  if (!type) {
                    clearType();
                    return;
                  }
                  field.onChange(type.code);
                  setValue("engine", type.name, { shouldDirty: true, shouldValidate: true });
                  const fuel = fuelIds.get(type.fuel?.toLocaleLowerCase("tr") ?? "");
                  if (fuel !== undefined) setValue("fuelTypeId", fuel, { shouldDirty: true });
                }}>
                <option value="">Motor ve donanım seçin veya elle girin</option>
                {typeCode && !selectedType && <option value={typeCode}>{engine || typeCode}</option>}
                {types.data?.map((type) => <option key={type.code} value={type.code}>{type.name}</option>)}
              </select>
            </FormControl>
            {typeCode && <p className="text-sm text-muted-foreground">Tip kodu {typeCode}{details && " · " + details}</p>}
            <FormMessage />
          </FormItem>
        )} />
      )}
      <FormField control={control} name="engine" render={({ field }) => (
        <FormItem>
          <FormLabel>Motor</FormLabel>
          <FormControl>
            <Input {...field} maxLength={250} placeholder="Örn. 1.2 VTi" onChange={(event) => {
              if (typeCode) setValue("veriApiTypeCode", "", { shouldDirty: true });
              field.onChange(event);
            }} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )} />
      {hasCatalogError ? (
        <p className="text-sm text-muted-foreground" role="status">Kataloğa erişilemiyor. Araç bilgilerini elle girebilirsiniz.</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {types.isFetching ? "Motor ve donanım tipleri yükleniyor…" : "Listede yoksa araç bilgilerini elle yazabilirsiniz."}
          {!!brands.data?.length && (
            <> Veri: <a className="underline" href="https://veriapi.pro" target="_blank" rel="noreferrer">VeriApi.Pro</a></>
          )}
        </p>
      )}
    </div>
  );
}

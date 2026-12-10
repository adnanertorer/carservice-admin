import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWatch, type Control } from "react-hook-form";
import type { z } from "zod";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import api from "@/core/api/axios";
import type { customerVehicleSchema } from "../schemas/customer-vehicle-schema";

type CatalogOption = { id: string; name: string };

export function VehicleCatalogFields({ control }: { control: Control<z.infer<typeof customerVehicleSchema>> }) {
  const brand = useWatch({ control, name: "brand" });
  const brandListId = useId();
  const modelListId = useId();
  const brands = useQuery({
    queryKey: ["vehicle-catalog", "brands"],
    queryFn: async ({ signal }) => (await api.get<CatalogOption[]>("/vehicle/catalog/brands", { signal })).data,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const brandId = brands.data?.find((item) =>
    item.name.localeCompare((brand ?? "").trim(), "tr", { sensitivity: "base" }) === 0
  )?.id;
  const models = useQuery({
    queryKey: ["vehicle-catalog", "models", brandId],
    queryFn: async ({ signal }) =>
      (await api.get<CatalogOption[]>("/vehicle/catalog/models", { params: { brand: brandId }, signal })).data,
    enabled: !!brandId,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });

  return (
    <div className="space-y-3">
      <FormField control={control} name="brand" render={({ field }) => (
        <FormItem>
          <FormLabel>Marka</FormLabel>
          <FormControl><Input {...field} list={brandListId} autoComplete="off" /></FormControl>
          <datalist id={brandListId}>
            {brands.data?.map((item) => <option key={item.id} value={item.name} />)}
          </datalist>
          <FormMessage />
        </FormItem>
      )} />
      <FormField control={control} name="model" render={({ field }) => (
        <FormItem>
          <FormLabel>Model</FormLabel>
          <FormControl><Input {...field} list={modelListId} autoComplete="off" /></FormControl>
          <datalist id={modelListId}>
            {models.data?.map((item) => <option key={item.id} value={item.name} />)}
          </datalist>
          <FormMessage />
        </FormItem>
      )} />
      {(brands.isError || models.isError) ? (
        <p className="text-sm text-muted-foreground" role="status">
          Katalog şu anda kullanılamıyor. Marka ve modeli elle girebilirsiniz.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Listede yoksa elle yazabilirsiniz.
          {!!brands.data?.length && (
            <> Veri: <a className="underline" href="https://veriapi.pro" target="_blank" rel="noreferrer">VeriApi.Pro</a></>
          )}
        </p>
      )}
    </div>
  );
}

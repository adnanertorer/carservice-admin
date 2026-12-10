import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/core/api/axios";

type ModelOptions = {
  brand: string;
  model: string;
  year: number;
  engine?: string;
  models: { modelId: number; modelName: string }[];
};
type Variant = {
  carId: number;
  name?: string;
  fuel?: string;
  powerKw?: number;
  engineCodes: string[];
  productionFrom?: string;
  productionTo?: string;
};
type Part = { articleNumber: string; brand?: string; name?: string; oeNumbers: string[] };
type PartPage = { parts: Part[]; hasMore: boolean; searchLimited?: boolean };

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function productionDate(value?: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.slice(5, 7) + "/" + value.slice(0, 4) : "";
}

function variantLabel(variant: Variant) {
  const production = [productionDate(variant.productionFrom), productionDate(variant.productionTo)].filter(Boolean).join("–");
  return [
    variant.name,
    variant.fuel,
    variant.powerKw ? `${variant.powerKw} kW` : "",
    variant.engineCodes.join(", "),
    production,
    `KType ${variant.carId}`,
  ].filter(Boolean).join(" · ");
}

export function PartsCatalogPicker({ mainServiceId, onSelect }: {
  mainServiceId: string;
  onSelect: (part: Part) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [modelId, setModelId] = useState("");
  const [carId, setCarId] = useState("");
  const [search, setSearch] = useState("");
  const [numberType, setNumberType] = useState<"part" | "oe">("part");
  const [lookup, setLookup] = useState({ query: "", oe: false });
  const [page, setPage] = useState(1);
  const url = `/mainservice/${encodeURIComponent(mainServiceId)}/parts-catalog`;
  const key = ["parts-catalog", mainServiceId];

  const models = useQuery({
    queryKey: [...key, "models"],
    queryFn: async ({ signal }) => (await api.get<ModelOptions>(`${url}/models`, { signal })).data,
    enabled: open && !!mainServiceId,
    retry: false,
  });
  const variants = useQuery({
    queryKey: [...key, "variants", modelId],
    queryFn: async ({ signal }) => (await api.get<Variant[]>(`${url}/variants`, { params: { modelId }, signal })).data,
    enabled: open && !!modelId,
    retry: false,
  });
  const parts = useQuery({
    queryKey: [...key, "parts", modelId, carId, lookup, page],
    queryFn: async ({ signal }) =>
      (await api.get<PartPage>(`${url}/parts`, { params: { modelId, carId, q: lookup.query || undefined, oe: lookup.oe || undefined, page }, signal })).data,
    enabled: open && !!carId && !!mainServiceId,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (!mainServiceId) return null;

  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? "Parça kataloğunu kapat" : "Katalogdan parça seç"}
      </Button>
      {open && (
        <div id={id} className="space-y-3 rounded-md border p-3">
          {(models.isFetching || variants.isFetching || parts.isFetching) && (
            <p className="text-sm text-muted-foreground" role="status">Katalog yükleniyor…</p>
          )}
          {(models.isError || variants.isError || parts.isError) && (
            <p className="text-sm text-muted-foreground" role="status">Kataloğa erişilemedi. Malzemeyi elle girebilirsiniz.</p>
          )}
          {models.data && (
            <p className="text-sm">{models.data.brand} {models.data.model} · {models.data.year}{models.data.engine && ` · ${models.data.engine}`}</p>
          )}
          {models.data && models.data.models.length === 0 && (
            <p className="text-sm text-muted-foreground">Araç için model eşleşmesi bulunamadı. Malzemeyi elle girebilirsiniz.</p>
          )}
          {!!models.data?.models.length && (
            <div className="grid gap-2">
              <Label htmlFor={`${id}-model`}>Model serisi</Label>
              <select id={`${id}-model`} className={selectClass} value={modelId} onChange={(event) => {
                setModelId(event.currentTarget.value);
                setCarId("");
              }}>
                <option value="">Model serisini seçin</option>
                {models.data.models.map((item) => <option key={item.modelId} value={item.modelId}>{item.modelName}</option>)}
              </select>
            </div>
          )}
          {modelId && variants.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">Bu model yılı için varyant bulunamadı. Malzemeyi elle girebilirsiniz.</p>
          )}
          {!!variants.data?.length && (
            <div className="grid gap-2">
              <Label htmlFor={`${id}-variant`}>Motor ve araç varyantı</Label>
              <select id={`${id}-variant`} className={selectClass} value={carId} onChange={(event) => {
                setCarId(event.currentTarget.value);
                setPage(1);
              }}>
                <option value="">Araç varyantını seçin</option>
                {variants.data.map((item) => <option key={item.carId} value={item.carId}>{variantLabel(item)}</option>)}
              </select>
            </div>
          )}
          {carId && (
            <>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-search`}>Parça veya OE numarası</Label>
                <select className={selectClass} aria-label="Numara türü" value={numberType}
                  onChange={(event) => setNumberType(event.currentTarget.value === "oe" ? "oe" : "part")}>
                  <option value="part">Parça numarası</option>
                  <option value="oe">OE numarası</option>
                </select>
                <div className="flex gap-2">
                  <Input id={`${id}-search`} value={search} maxLength={80} onChange={(event) => setSearch(event.currentTarget.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        setLookup({ query: search.trim(), oe: numberType === "oe" });
                        setPage(1);
                      }
                    }}
                  />
                  <Button type="button" variant="outline" onClick={() => {
                    setLookup({ query: search.trim(), oe: numberType === "oe" });
                    setPage(1);
                  }}>Ara</Button>
                </div>
              </div>
              {parts.data?.searchLimited && (
                <p className="text-sm text-muted-foreground" role="status">Arama sınırına ulaşıldı. Katalogda daha fazla eşleşme olabilir.</p>
              )}
              {parts.data?.parts.length === 0 && !parts.data.searchLimited && (
                <p className="text-sm text-muted-foreground">Bu araç için parça bulunamadı.</p>
              )}
              {!!parts.data?.parts.length && (
                <div className="max-h-72 space-y-1 overflow-auto">
                  {parts.data.parts.map((part, index) => (
                    <Button type="button" variant="ghost" key={`${part.brand}-${part.articleNumber}-${index}`}
                      className="h-auto w-full justify-start whitespace-normal text-left"
                      onClick={() => { onSelect(part); setOpen(false); }}>
                      <span>
                        <span className="block">{[part.name, part.brand, part.articleNumber].filter(Boolean).join(" · ")}</span>
                        {!!part.oeNumbers.length && <span className="text-xs text-muted-foreground">OE: {part.oeNumbers.join(", ")}</span>}
                      </span>
                    </Button>
                  ))}
                </div>
              )}
              {(page > 1 || parts.data?.hasMore) && (
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" disabled={page === 1 || parts.isFetching} onClick={() => setPage(page - 1)}>Önceki</Button>
                  <span className="text-sm">{page}</span>
                  <Button type="button" variant="outline" disabled={!parts.data?.hasMore || parts.isFetching} onClick={() => setPage(page + 1)}>Sonraki</Button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

import { useId, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { validStockQuantity, type StockMaterial } from "./stock-material";
import { useStockUnits } from "@/features/stock/stock-units";

const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const quantity = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });

type SellableItem = {
  id: string;
  name: string;
  code?: string;
  brand?: string;
  unit: string;
  saleUnitPrice: number;
  quantity: number;
};

export function StockMaterialPicker({ value, onChange, error }: {
  value: StockMaterial | null;
  onChange: (material: StockMaterial | null) => void;
  error?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const units = useStockUnits();
  const usageUnits = units.data?.filter((unit) => unit.baseCode === value?.unit) ?? [];
  const selectedUnit = usageUnits.find((unit) => unit.code === (value?.usageUnit ?? value?.unit));
  const stock = useQuery({
    queryKey: ["stock", "items", "sellable", query, page],
    enabled: open,
    queryFn: async ({ signal }) => (await api.get<{ items: SellableItem[]; hasMore: boolean }>("/stock/items", {
      params: { sellableOnly: true, q: query || undefined, page }, signal,
    })).data,
  });

  function applySearch() {
    setQuery(search.trim());
    setPage(1);
  }

  function searchOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      applySearch();
    }
  }

  return (
    <section className="space-y-3">
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Stok listesini kapat" : value ? "Stok malzemesini değiştir" : "Stoktan malzeme seç"}
      </Button>
      {open && (
        <div className="space-y-3 rounded-md border p-3">
          <Label htmlFor={id + "-search"}>Malzeme adı, kodu veya markası</Label>
          <div className="flex gap-2">
            <Input id={id + "-search"} value={search} maxLength={150}
              onChange={(event) => setSearch(event.currentTarget.value)} onKeyDown={searchOnEnter} />
            <Button type="button" variant="outline" onClick={applySearch}>Ara</Button>
          </div>
          {stock.isPending && <p role="status" className="text-sm text-muted-foreground">Yükleniyor…</p>}
          {stock.isError && <p role="alert" className="text-sm text-destructive">Stok listesi yüklenemedi.</p>}
          {stock.data?.items.length === 0 && <p className="text-sm text-muted-foreground">Satışa açık malzeme bulunamadı.</p>}
          <ul className="max-h-60 overflow-y-auto">
            {stock.data?.items.map((item) => (
              <li key={item.id}>
                <Button type="button" variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left"
                  onClick={() => {
                    onChange({ id: item.id, name: [item.name, item.code].filter(Boolean).join(" · "),
                      unit: item.unit, unitPrice: item.saleUnitPrice, quantity: "1" });
                    setOpen(false);
                  }}>
                  <span>
                    <span className="block">{[item.name, item.code, item.brand].filter(Boolean).join(" · ")}</span>
                    <span className="text-xs text-muted-foreground">
                      {money.format(item.saleUnitPrice)} / {item.unit} · Stokta {quantity.format(item.quantity)} {item.unit}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          {(page > 1 || stock.data?.hasMore) && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={page === 1 || stock.isFetching} onClick={() => setPage(page - 1)}>Önceki</Button>
              <Button type="button" variant="outline" disabled={!stock.data?.hasMore || stock.isFetching} onClick={() => setPage(page + 1)}>Sonraki</Button>
            </div>
          )}
        </div>
      )}
      {value && (
        <div className="space-y-3 rounded-md border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{value.name}</p>
            <Button type="button" variant="ghost" onClick={() => onChange(null)}>Seçimi kaldır</Button>
          </div>
          <div className="space-y-2">
            <Label htmlFor={id + "-quantity"}>Kullanılan miktar ({selectedUnit?.label ?? value.unit})</Label>
            <div className="flex gap-2">
              <Input id={id + "-quantity"} type="number" value={value.quantity} required
                min={selectedUnit?.step} step={selectedUnit?.step} disabled={!selectedUnit}
                onChange={(event) => onChange({ ...value, quantity: event.currentTarget.value })} />
              {usageUnits.length > 1 && <select aria-label="Kullanım birimi"
                className="rounded-md border border-input bg-background px-2 text-sm"
                value={selectedUnit?.code ?? value.unit} onChange={(event) => {
                  const next = usageUnits.find((unit) => unit.code === event.currentTarget.value);
                  if (!next || !selectedUnit) return;
                  const converted = Number(value.quantity) * selectedUnit.toBaseFactor / next.toBaseFactor;
                  onChange({ ...value, usageUnit: next.code,
                    quantity: value.quantity ? String(Number(converted.toFixed(3))) : "" });
                }}>
                {usageUnits.map((unit) => <option key={unit.code} value={unit.code}>{unit.label}</option>)}
              </select>}
            </div>
          </div>
          <p className="text-sm">Birim satış fiyatı {money.format(value.unitPrice)} / {value.unit}</p>
          <p className="text-sm font-medium">
            Kullanılan malzeme maliyeti {selectedUnit && validStockQuantity(value, units.data)
              ? money.format(Number(value.quantity) * selectedUnit.toBaseFactor * value.unitPrice) : "—"}
          </p>
          {units.isError && <p role="alert" className="text-sm text-destructive">Stok birimleri yüklenemedi.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      )}
    </section>
  );
}

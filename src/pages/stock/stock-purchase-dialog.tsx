import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Supplier = { id: string; name: string };
type Purchase = {
  id: string;
  supplierName?: string;
  packageLitres: number;
  packageCount: number;
  packagePrice: number;
  remainingLitres: number;
  openingBalance: boolean;
  receivedAt: string;
};

const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const litres = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });

function requestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function StockPurchaseDialog({ product, onClose }: {
  product: { id: string; name: string; quantity: number; supplierId?: string | null; tracksPackages: boolean };
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [id] = useState(requestId);
  const [supplierId, setSupplierId] = useState(product.supplierId ?? "");
  const [packageLitres, setPackageLitres] = useState("5");
  const [packageCount, setPackageCount] = useState("1");
  const [packagePrice, setPackagePrice] = useState("");
  const url = "/stock/items/" + product.id + "/purchases";
  const historyKey = ["stock", "purchases", product.id];

  const suppliers = useQuery({
    queryKey: ["stock", "suppliers"],
    queryFn: async ({ signal }) => (await api.get<Supplier[]>("/stock/suppliers", { signal })).data,
  });
  const history = useQuery({
    queryKey: historyKey,
    queryFn: async ({ signal }) => (await api.get<Purchase[]>(url, { signal })).data,
  });
  const save = useMutation({
    mutationFn: () => api.post(url, {
      requestId: id, supplierId, packageLitres: Number(packageLitres),
      packageCount: Number(packageCount), packagePrice: Number(packagePrice),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["stock", "items"] }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
      ]);
      onClose();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Paket alımı</DialogTitle>
          <DialogDescription>{product.name} · Eldeki stok {litres.format(product.quantity)} L</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="receipt-supplier">Tedarikçi</Label>
            <select id="receipt-supplier" className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={supplierId} onChange={(event) => setSupplierId(event.currentTarget.value)} required>
              <option value="">Tedarikçi seçin</option>
              {suppliers.data?.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
            </select>
            {suppliers.isError && <p role="alert" className="text-sm text-destructive">Tedarikçiler yüklenemedi.</p>}
            {suppliers.data?.length === 0 && <Link className="text-sm underline" to="/suppliers">Tedarikçi ekle</Link>}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="receipt-volume">Kutu hacmi (L)</Label>
              <Input id="receipt-volume" type="number" min={0.001} step={0.001} required value={packageLitres}
                onChange={(event) => setPackageLitres(event.currentTarget.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="receipt-count">Kutu adedi</Label>
              <Input id="receipt-count" type="number" min={1} max={1_000_000} step={1} required value={packageCount}
                onChange={(event) => setPackageCount(event.currentTarget.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="receipt-price">Kutu alış fiyatı (₺)</Label>
              <Input id="receipt-price" type="number" min={0} step={0.01} required value={packagePrice}
                onChange={(event) => setPackagePrice(event.currentTarget.value)} />
            </div>
          </div>
          <p className="text-sm">Stoğa eklenecek miktar {litres.format(Number(packageCount) * Number(packageLitres))} L</p>
          {!product.tracksPackages && product.quantity > 0 && (
            <p className="text-sm text-muted-foreground">İlk paket alımında mevcut litre bakiyesi stok kartındaki alış fiyatıyla devredilir.</p>
          )}
          {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Paket alımı kaydedilemedi.")}</p>}
          <DialogFooter>
            <Button type="submit" disabled={save.isPending || !suppliers.data?.length}>{save.isPending ? "Kaydediliyor…" : "Alımı kaydet"}</Button>
          </DialogFooter>
        </form>
        <section className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-semibold">Önceki alımlar</h3>
          {history.isPending && <p role="status" className="text-sm">Yükleniyor…</p>}
          {history.isError && <p role="alert" className="text-sm text-destructive">Alımlar yüklenemedi.</p>}
          {history.data?.length === 0 && <p className="text-sm text-muted-foreground">Paket alımı kaydı bulunamadı.</p>}
          <ul className="max-h-56 divide-y overflow-y-auto">
            {history.data?.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-1 py-2 text-sm">
                <div>
                  <p>{entry.openingBalance ? "Başlangıç bakiyesi" : litres.format(entry.packageLitres) + " L × " + entry.packageCount}</p>
                  <p className="text-muted-foreground">{entry.supplierName || "—"} · {date.format(new Date(entry.receivedAt))}
                    {" · "}{money.format(entry.packagePrice)}{entry.openingBalance ? "" : " / kutu"}</p>
                </div>
                <p className="whitespace-nowrap">Kalan {litres.format(entry.remainingLitres)} L</p>
              </li>
            ))}
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  );
}

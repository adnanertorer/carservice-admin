import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type NamedItem = { id: string; name: string };
type Purchase = {
  id: string; supplierName?: string; packageLitres: number; packageCount: number;
  packagePrice: number; remainingLitres: number; openingBalance: boolean; receivedAt: string;
  unit: string; cashAccountName?: string; paidAmount?: number | null;
};
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const qty = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "Europe/Istanbul" });
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function requestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function StockPurchaseDialog({ product, onClose }: {
  product: { id: string; name: string; unit: string; quantity: number; supplierId?: string | null; tracksPackages: boolean };
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [id] = useState(requestId);
  const isPack = product.unit === "litre";
  const [count, setCount] = useState("1");
  const [amount, setAmount] = useState(isPack ? "5" : "1");
  const [price, setPrice] = useState("");
  const [supplierId, setSupplierId] = useState(product.supplierId ?? "");
  const url = "/stock/items/" + product.id + "/purchases";
  const historyKey = ["stock", "purchases", product.id];
  const suppliers = useQuery({
    queryKey: ["stock", "suppliers"],
    queryFn: async ({ signal }) => (await api.get<NamedItem[]>("/stock/suppliers", { signal })).data,
  });
  const accounts = useQuery({
    queryKey: ["cash-accounts", "accounts"],
    queryFn: async ({ signal }) => (await api.get<NamedItem[]>("/cash/accounts", { signal })).data,
  });
  const history = useQuery({
    queryKey: historyKey,
    queryFn: async ({ signal }) => (await api.get<Purchase[]>(url, { signal })).data,
  });
  const save = useMutation({
    mutationFn: (data: FormData) => api.post(url, { requestId: id, supplierId, packageLitres: amount,
      packageCount: Number(count), packagePrice: price, cashAccountId: data.get("cashAccountId") || "00000000-0000-0000-0000-000000000000",
      description: data.get("description") }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["stock", "items"] }),
        client.invalidateQueries({ queryKey: ["stock", "activity"] }),
        client.invalidateQueries({ queryKey: ["cash-accounts"] }),
      ]);
      onClose();
    },
  });
  const hasPayment = Number(price) > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!save.isPending) save.mutate(new FormData(event.currentTarget));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Stok alımı</DialogTitle>
          <DialogDescription>{product.name} · Eldeki {qty.format(product.quantity)} {product.unit}</DialogDescription></DialogHeader>
        <form onSubmit={submit}>
          <fieldset disabled={save.isPending} className="space-y-3">
            <div className="space-y-2"><Label htmlFor="receipt-supplier">Tedarikçi</Label>
              <select id="receipt-supplier" className={selectClass} value={supplierId}
                onChange={(event) => setSupplierId(event.currentTarget.value)} required>
                <option value="">Tedarikçi seçin</option>
                {suppliers.data?.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
              </select>
              {suppliers.data?.length === 0 && <Link to="/suppliers" className="text-sm underline">Tedarikçi ekle</Link>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="receipt-volume">{isPack ? "Kutu hacmi (L)" : "Alınan miktar (" + product.unit + ")"}</Label>
                <Input id="receipt-volume" type="number" min={product.unit === "adet" || product.unit === "takım" ? 1 : 0.001}
                  step={product.unit === "adet" || product.unit === "takım" ? 1 : 0.001}
                  required value={amount} onChange={(event) => setAmount(event.currentTarget.value)} />
              </div>
              {isPack && <div className="space-y-2"><Label htmlFor="receipt-count">Kutu adedi</Label>
                <Input id="receipt-count" type="number" min={1} max={1_000_000} step={1} required value={count}
                  onChange={(event) => setCount(event.currentTarget.value)} /></div>}
              <div className="space-y-2"><Label htmlFor="receipt-price">{isPack ? "Kutu başına alış fiyatı (₺)" : "Toplam alış tutarı (₺)"}</Label>
                <Input id="receipt-price" type="number" min={0} step={0.01} required value={price}
                  onChange={(event) => setPrice(event.currentTarget.value)} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="receipt-cash">Ödeme kasası</Label>
              <select id="receipt-cash" name="cashAccountId" className={selectClass} required={hasPayment} disabled={!hasPayment}>
                <option value="">Kasa seçin</option>
                {accounts.data?.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
              {hasPayment && accounts.data?.length === 0 && <Link to="/cash-accounts" className="text-sm underline">Kasa tanımla</Link>}
            </div>
            <div className="space-y-2"><Label htmlFor="receipt-note">Açıklama (isteğe bağlı)</Label>
              <Input id="receipt-note" name="description" maxLength={250} /></div>
            <p className="text-sm">Stoğa eklenecek {qty.format(Number(amount) * Number(count))} {product.unit}
              {" · "}Toplam ödeme {money.format(Number(price) * Number(count))}</p>
            {!product.tracksPackages && product.quantity > 0 &&
              <p className="text-sm text-muted-foreground">Mevcut miktar, stok kartındaki alış bilgileriyle başlangıç stoğuna aktarılır.</p>}
            {(suppliers.isError || accounts.isError) &&
              <p role="alert" className="text-sm text-destructive">Tedarikçi veya kasa listesi yüklenemedi.</p>}
            {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Stok alımı kaydedilemedi.")}</p>}
            <DialogFooter><Button type="submit" disabled={!suppliers.data?.length || (hasPayment && !accounts.data?.length)}>
              {save.isPending ? "Kaydediliyor…" : "Alımı kaydet"}</Button></DialogFooter>
          </fieldset>
        </form>
        <section className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-semibold">Önceki alımlar</h3>
          {history.isError && <p role="alert" className="text-sm text-destructive">Alımlar yüklenemedi.</p>}
          {history.data?.length === 0 && <p className="text-sm text-muted-foreground">Alım kaydı bulunamadı.</p>}
          <ul className="max-h-44 divide-y overflow-y-auto">
            {history.data?.filter((entry) => !entry.openingBalance).map((entry) => (
              <li key={entry.id} className="py-2 text-sm">
                <p>{date.format(new Date(entry.receivedAt))} · {entry.supplierName ?? "—"} · {qty.format(entry.packageLitres * entry.packageCount)} {entry.unit}</p>
                {entry.unit === "litre" && <p className="text-muted-foreground">
                  {entry.packageCount} kutu × {qty.format(entry.packageLitres)} L · {money.format(entry.packagePrice)} / kutu
                </p>}
                <p className="text-muted-foreground">
                  {entry.paidAmount == null ? "Kasa kaydı yok" : money.format(entry.paidAmount) + " ödendi"}
                  {entry.cashAccountName && " · " + entry.cashAccountName}
                  {" · Kalan "}{qty.format(entry.remainingLitres)} {entry.unit}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  );
}

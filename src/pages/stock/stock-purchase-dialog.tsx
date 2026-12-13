import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStockUnits } from "@/features/stock/stock-units";
import { InvoicePreview } from "@/components/invoice-preview";
import type { InvoiceParty } from "@/components/invoice-sheet";
import { StockPurchaseReturns } from "./stock-purchase-returns";

type NamedItem = { id: string; name: string };
type Purchase = {
  id: string; supplierName?: string; packageLitres: number; packageCount: number;
  packagePrice: number; remainingLitres: number; openingBalance: boolean; receivedAt: string;
  unit: string; cashAccountName?: string; paidAmount?: number | null; totalAmount: number; saleUnitPrice?: number | null;
  boxesPerCarton?: number | null;
};
type Invoice = {
  number: string; date: string; supplierInvoiceNumber?: string; supplierName: string; itemName: string;
  unit: string; packageQuantity: number; packageCount: number; quantity: number; total: number; boxesPerCarton?: number | null;
  netAmount: number; vatAmount: number; vatRate?: number | null; vatIncluded: boolean;
  supplier?: InvoiceParty; buyer?: InvoiceParty;
};
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const qty = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "Europe/Istanbul" });
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const businessDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });

function packagingDescription(unit: string, boxes: number, litres: number, boxesPerCarton?: number | null) {
  if (unit === "adet" && boxesPerCarton)
    return `${boxes / boxesPerCarton} koli × ${boxesPerCarton} adet`;

  return boxesPerCarton
    ? `${boxes / boxesPerCarton} koli × ${boxesPerCarton} kutu × ${qty.format(litres)} L`
    : `${boxes} kutu × ${qty.format(litres)} L`;
}

function purchaseAmounts(price: string, count: string, vatRate: string, included: boolean) {
  const packages = Number(count);
  if (!/^\d*(?:\.\d{0,2})?$/.test(price) || !Number.isSafeInteger(packages) || packages < 1) return null;
  const [major, fraction = ""] = price.split(".");
  const entered = BigInt(major + fraction.padEnd(2, "0")) * BigInt(packages);
  const rate = BigInt(vatRate || "0");
  const divisor = 100n + rate;
  const net = included ? (entered * 100n + divisor / 2n) / divisor : entered;
  const vat = included ? entered - net : (entered * rate + 50n) / 100n;
  return { net, vat, total: net + vat };
}

function formatCents(cents: bigint) {
  return money.formatToParts(cents / 100n)
    .map((part) => part.type === "fraction" ? String(cents % 100n).padStart(2, "0") : part.value)
    .join("");
}

function requestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function StockPurchaseDialog({ product, stockBalance, onClose }: {
  stockBalance?: number;
  product: { id: string; name: string; unit: string; quantity: number; supplierId?: string | null; tracksPackages: boolean;
    isSellable: boolean; saleUnitPrice: number | null; purchaseUnitPrice: number | null };
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [id] = useState(requestId);
  const isPack = product.unit === "litre";
  const supportsCartons = isPack || product.unit === "adet";
  const units = useStockUnits();
  const unit = units.data?.find((entry) => entry.code === product.unit);
  const hasOpeningStock = !product.tracksPackages && product.quantity > 0;
  const [count, setCount] = useState("1");
  const [carton, setCarton] = useState(false);
  const [boxesPerCarton, setBoxesPerCarton] = useState("10");
  const [amount, setAmount] = useState(isPack ? "5" : "1");
  const [price, setPrice] = useState("");
  const [vatRate, setVatRate] = useState("");
  const [vatIncluded, setVatIncluded] = useState(false);
  const [supplierId, setSupplierId] = useState(product.supplierId ?? "");
  const [payment, setPayment] = useState<Purchase>();
  const [invoiceId, setInvoiceId] = useState<string>();
  const [returnPurchaseId, setReturnPurchaseId] = useState<string>();
  const url = "/stock/items/" + product.id + "/purchases";
  const historyKey = ["stock", "purchases", product.id];
  const priceCount = isPack || carton ? count : "1";
  const packageAmount = carton && !isPack ? "1" : amount;
  const packageCount = Number(priceCount) * (carton ? Number(boxesPerCarton) : 1);
  const tooManyBoxes = packageCount > 1_000_000;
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
  const returnPurchase = history.data?.find((entry) => entry.id === returnPurchaseId);
  const save = useMutation({
    mutationFn: (data: FormData) => api.post(url, { requestId: id, supplierId, packageLitres: packageAmount,
      packageCount, boxesPerCarton: carton ? Number(boxesPerCarton) : null, packagePrice: price,
      cashAccountId: data.get("cashAccountId") || "00000000-0000-0000-0000-000000000000",
      description: data.get("description"), invoiceDate: data.get("invoiceDate"),
      supplierInvoiceNumber: data.get("supplierInvoiceNumber"), vatRate: vatRate ? Number(vatRate) : null,
      vatIncluded: Boolean(vatRate) && vatIncluded, vatAmount: data.get("vatAmount") || null,
      saleUnitPrice: data.get("saleUnitPrice") || null, openingStockSupplierId: data.get("openingStockSupplierId") || null,
      openingStockUnitPrice: data.get("openingStockUnitPrice") || null }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["stock", "items"] }),
        client.invalidateQueries({ queryKey: ["stock", "activity"] }),
        client.invalidateQueries({ queryKey: ["cash-accounts"] }),
      ]);
      await client.invalidateQueries({ queryKey: historyKey });
      setInvoiceId(id);
    },
  });
  const hasPayment = Number(price) > 0;
  const amounts = purchaseAmounts(price, priceCount, vatRate, Boolean(vatRate) && vatIncluded);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!save.isPending && unit && !tooManyBoxes) save.mutate(new FormData(event.currentTarget));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className={invoiceId || returnPurchase ? "max-h-[90dvh] overflow-y-auto sm:max-w-4xl" : "max-h-[90dvh] overflow-y-auto"}>
        <DialogHeader><DialogTitle>{invoiceId ? "Fatura önizleme" : returnPurchase ? "Tedarikçi iadeleri" : "Stok alımı"}</DialogTitle>
          <DialogDescription>{product.name}{stockBalance != null && ' · Eldeki ' + qty.format(stockBalance) + " " + product.unit}</DialogDescription></DialogHeader>
        {invoiceId ? <PurchaseInvoice purchaseId={invoiceId} onClose={onClose} />
          : returnPurchase ? <StockPurchaseReturns key={returnPurchase.id} purchase={returnPurchase} createRequestId={requestId}
              historyKey={historyKey} onClose={() => setReturnPurchaseId(undefined)} />
          : payment ? <HistoricalPurchasePayment purchase={payment} accounts={accounts.data ?? []}
              onCancel={() => setPayment(undefined)} onSaved={async () => {
                await Promise.all([
                  client.invalidateQueries({ queryKey: historyKey }),
                  client.invalidateQueries({ queryKey: ["stock", "activity"] }),
                  client.invalidateQueries({ queryKey: ["cash-accounts"] }),
                ]);
                setPayment(undefined);
              }} /> : <>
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
            {supportsCartons && <div className="space-y-2">
              <Label htmlFor="receipt-packaging">Alım ambalajı</Label>
              <select id="receipt-packaging" className={selectClass} value={carton ? "carton" : "box"}
                onChange={(event) => setCarton(event.currentTarget.value === "carton")}>
                <option value="box">{isPack ? "Kutu" : "Adet"}</option><option value="carton">Koli</option>
              </select>
            </div>}
            <div className="grid gap-3 sm:grid-cols-2">
              {(isPack || !carton) && <div className="space-y-2">
                <Label htmlFor="receipt-volume">{isPack ? "Kutu hacmi (L)" : "Alınan miktar (" + product.unit + ")"}</Label>
                <Input id="receipt-volume" type="number" min={unit?.step} step={unit?.step}
                  required value={amount} onChange={(event) => setAmount(event.currentTarget.value)} />
              </div>}
              {(isPack || carton) && <div className="space-y-2"><Label htmlFor="receipt-count">{carton ? "Koli adedi" : "Kutu adedi"}</Label>
                <Input id="receipt-count" type="number" min={1} max={1_000_000} step={1} required value={count}
                  onChange={(event) => setCount(event.currentTarget.value)} /></div>}
              {carton && <div className="space-y-2"><Label htmlFor="receipt-boxes">{isPack ? "Koli başına kutu adedi" : "Koli başına ürün adedi"}</Label>
                <Input id="receipt-boxes" type="number" min={1} max={1_000_000} step={1} required value={boxesPerCarton}
                  onChange={(event) => setBoxesPerCarton(event.currentTarget.value)} /></div>}
              <div className="space-y-2"><Label htmlFor="receipt-price">
                {carton ? "Koli başına alış fiyatı (₺)" : isPack ? "Kutu başına alış fiyatı (₺)" : "Alış tutarı (₺)"}</Label>
                <Input id="receipt-price" type="number" min={0} step={0.01} required value={price}
                  onChange={(event) => setPrice(event.currentTarget.value)} /></div>
              {product.isSellable && <div className="space-y-2">
                <Label htmlFor="receipt-sale-price">Birim satış fiyatı (₺ / {product.unit})</Label>
                <Input id="receipt-sale-price" name="saleUnitPrice" type="number" min={0} step={0.01} required
                  defaultValue={product.saleUnitPrice ?? undefined} />
              </div>}
            </div>
            {hasOpeningStock && <fieldset className="space-y-2 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">Mevcut stok bakiyesinin alış bilgileri</legend>
              <p className="text-sm text-muted-foreground">Bu bilgiler eldeki {qty.format(product.quantity)} {product.unit} için kullanılır.</p>
              <Label htmlFor="opening-stock-supplier">Açılış tedarikçisi</Label>
              <select id="opening-stock-supplier" name="openingStockSupplierId" className={selectClass}
                defaultValue={product.supplierId ?? ""} required>
                <option value="">Tedarikçi seçin</option>
                {suppliers.data?.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
              </select>
              <Label htmlFor="opening-stock-price">Açılış birim alış fiyatı (₺ / {product.unit})</Label>
              <Input id="opening-stock-price" name="openingStockUnitPrice" type="number" min={0} step={0.01} required
                defaultValue={product.purchaseUnitPrice ?? undefined} />
            </fieldset>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="receipt-vat-rate">KDV oranı</Label>
                <select id="receipt-vat-rate" className={selectClass} value={vatRate}
                  onChange={(event) => setVatRate(event.currentTarget.value)}>
                  <option value="">KDV yok</option>
                  <option value="1">%1</option>
                  <option value="10">%10</option>
                  <option value="20">%20</option>
                </select>
              </div>
              {vatRate && <>
                <div className="space-y-2"><Label htmlFor="receipt-vat-mode">Girilen fiyat</Label>
                  <select id="receipt-vat-mode" className={selectClass} value={vatIncluded ? "included" : "excluded"}
                    onChange={(event) => setVatIncluded(event.currentTarget.value === "included")}>
                    <option value="excluded">KDV hariç</option>
                    <option value="included">KDV dahil</option>
                  </select>
                </div>
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="receipt-vat-amount">Faturadaki toplam KDV tutarı (₺)</Label>
                  <Input id="receipt-vat-amount" name="vatAmount" type="number" min={0} step={0.01}
                    aria-describedby="receipt-vat-help" />
                  <p id="receipt-vat-help" className="text-sm text-muted-foreground">
                    Boş bırakırsan hesaplanan KDV tutarı kullanılır.
                  </p>
                </div>
              </>}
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
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="invoice-date">Fatura tarihi</Label>
                <Input id="invoice-date" name="invoiceDate" type="date" min="1900-01-01"
                  max={businessDay.format(new Date())} defaultValue={businessDay.format(new Date())} required />
              </div>
              <div className="space-y-2"><Label htmlFor="supplier-invoice-number">Tedarikçi fatura numarası</Label>
                <Input id="supplier-invoice-number" name="supplierInvoiceNumber" maxLength={100} />
              </div>
            </div>
            <p className="text-sm">Stoğa eklenecek {qty.format(Number(packageAmount) * packageCount)} {product.unit}</p>
            {tooManyBoxes && <p role="alert" className="text-sm text-destructive">Toplam {isPack ? "kutu" : "ürün"} adedi 1.000.000’u aşamaz.</p>}
            {amounts && <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
              {vatRate && <>
                <dt>KDV matrahı</dt><dd>{formatCents(amounts.net)}</dd>
                <dt>Hesaplanan KDV (%{vatRate})</dt><dd>{formatCents(amounts.vat)}</dd>
              </>}
              <dt className="font-semibold">Toplam ödeme</dt><dd className="font-semibold">{formatCents(amounts.total)}</dd>
            </dl>}
            {units.isError && <p role="alert" className="text-sm text-destructive">Stok birimleri yüklenemedi.</p>}
            {(suppliers.isError || accounts.isError) &&
              <p role="alert" className="text-sm text-destructive">Tedarikçi veya kasa listesi yüklenemedi.</p>}
            {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Stok alımı kaydedilemedi.")}</p>}
            <DialogFooter><Button type="submit" disabled={!unit || tooManyBoxes || !suppliers.data?.length || (hasPayment && !accounts.data?.length)}>
              {save.isPending ? "Kaydediliyor…" : "Alımı ve faturayı kaydet"}</Button></DialogFooter>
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
                {(entry.unit === "litre" || entry.boxesPerCarton) && <p className="text-muted-foreground">
                  {packagingDescription(entry.unit, entry.packageCount, entry.packageLitres, entry.boxesPerCarton)} · {money.format(entry.packagePrice)} / {entry.boxesPerCarton ? "koli" : "kutu"}
                </p>}
                <p className="text-muted-foreground">
                  {entry.paidAmount == null ? "Kasa kaydı yok" : money.format(entry.paidAmount) + " ödendi"}
                  {entry.cashAccountName && " · " + entry.cashAccountName}
                  {" · Kalan "}{qty.format(entry.remainingLitres)} {entry.unit}
                </p>
                {entry.saleUnitPrice != null && <p className="text-muted-foreground">
                  Alımda belirlenen satış fiyatı {money.format(entry.saleUnitPrice)} / {entry.unit}
                </p>}
                <div className="mt-1 flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setInvoiceId(entry.id)}>Faturayı görüntüle</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setReturnPurchaseId(entry.id)}>İadeler</Button>
                  {entry.paidAmount == null && entry.totalAmount > 0 &&
                    <Button type="button" variant="outline" size="sm" onClick={() => setPayment(entry)}>Kasaya işle</Button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
        </>}
      </DialogContent>
    </Dialog>
  );
}

function HistoricalPurchasePayment({ purchase, accounts, onCancel, onSaved }: {
  purchase: Purchase; accounts: NamedItem[]; onCancel: () => void; onSaved: () => Promise<void>;
}) {
  const [id] = useState(requestId);
  const save = useMutation({
    mutationFn: (data: FormData) => api.post("/stock/purchases/" + purchase.id + "/payment", {
      requestId: id, cashAccountId: data.get("account"), paymentDate: data.get("date"), description: data.get("description"),
    }),
    onSuccess: onSaved,
  });

  return <form onSubmit={(event) => { event.preventDefault(); if (!save.isPending) save.mutate(new FormData(event.currentTarget)); }}>
    <fieldset className="space-y-3" disabled={save.isPending}>
      <h3 className="font-semibold">Alım ödemesini kasaya işle</h3>
      <p className="text-sm">{purchase.supplierName} · {money.format(purchase.totalAmount)} kasa çıkışı</p>
      <p className="text-sm text-muted-foreground">Açılış bakiyesine dahil edilmemiş ödemeleri kaydedin.</p>
      <div className="space-y-2"><Label htmlFor="historical-purchase-account">Ödeme kasası</Label>
        <select id="historical-purchase-account" name="account" className={selectClass} required>
          <option value="">Kasa seçin</option>
          {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
        </select>
        {accounts.length === 0 && <Link to="/cash-accounts" className="text-sm underline">Kasa tanımla</Link>}
      </div>
      <div className="space-y-2"><Label htmlFor="historical-purchase-date">Ödeme tarihi</Label>
        <Input id="historical-purchase-date" name="date" type="date" min="1900-01-01"
          max={businessDay.format(new Date())} defaultValue={businessDay.format(new Date(purchase.receivedAt))} required />
      </div>
      <div className="space-y-2"><Label htmlFor="historical-purchase-note">Açıklama</Label>
        <Input id="historical-purchase-note" name="description" maxLength={250} />
      </div>
      {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Alım ödemesi kaydedilemedi.")}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Geri</Button>
        <Button type="submit" disabled={!accounts.length}>{save.isPending ? "Kaydediliyor…" : "Kasa çıkışını onayla"}</Button>
      </DialogFooter>
    </fieldset>
  </form>;
}

function PurchaseInvoice({ purchaseId, onClose }: { purchaseId: string; onClose: () => void }) {
  const invoice = useQuery({
    queryKey: ["stock", "invoice", purchaseId],
    queryFn: async ({ signal }) => (await api.get<Invoice>("/stock/purchases/" + purchaseId + "/invoice", { signal })).data,
  });

  const document = invoice.data;
  if (invoice.isError) return <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(invoice.error, "Fatura yüklenemedi.")}</p>;
  if (!document) return <p role="status">Fatura yükleniyor…</p>;

  return <InvoicePreview onClose={onClose} invoice={{
    ...document, title: "Mal Alım Faturası", note: "Uygulama içi mal alım belgesi",
    seller: document.supplier ?? { name: document.supplierName }, sellerLabel: "Tedarikçi", lineLabel: "Malzeme",
    details: document.supplierInvoiceNumber ? [{ label: "Tedarikçi Fatura No", value: document.supplierInvoiceNumber }] : [],
    lines: [{ ...document, description: document.itemName,
      detail: document.unit === "litre" || document.boxesPerCarton
        ? packagingDescription(document.unit, document.packageCount, document.packageQuantity, document.boxesPerCarton) : undefined }],
  }} />;
}

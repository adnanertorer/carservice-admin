import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogFooter } from "@/components/ui/dialog";
import { InvoicePreview } from "@/components/invoice-preview";
import type { InvoiceParty } from "@/components/invoice-sheet";
import { useStockUnits } from "@/features/stock/stock-units";

type ReturnRecord = { id: string; quantity: number; invoiceDate: string; netAmount: number; vatAmount: number; note?: string };
type ReturnInvoice = {
  number: string;
  return: ReturnRecord;
  purchase: { number: string; supplierInvoiceNumber?: string; supplierName: string; supplier?: InvoiceParty;
    buyer?: InvoiceParty; itemName: string; unit: string; vatRate?: number | null; vatIncluded: boolean };
};
type Purchase = { id: string; supplierName?: string; unit: string; remainingLitres: number };

const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const qty = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" });

export function StockPurchaseReturns({ purchase, createRequestId, historyKey, onClose }: {
  purchase: Purchase; createRequestId: () => string; historyKey: string[]; onClose: () => void;
}) {
  const [invoiceId, setInvoiceId] = useState<string>();
  const [editing, setEditing] = useState(false);
  const url = `/stock/purchases/${purchase.id}/returns`;
  const returns = useQuery({
    queryKey: ["stock", "returns", purchase.id],
    queryFn: async ({ signal }) => (await api.get<ReturnRecord[]>(url, { signal })).data,
  });

  if (invoiceId) return <ReturnInvoicePreview url={`${url}/${invoiceId}/invoice`} onClose={() => setInvoiceId(undefined)} />;

  return <section className="space-y-3">
    <p className="text-sm">{purchase.supplierName ?? "Tedarikçi"} · Kalan {qty.format(purchase.remainingLitres)} {purchase.unit}</p>
    {editing ? <ReturnEditor purchase={purchase} url={url} createRequestId={createRequestId} historyKey={historyKey}
      onCancel={() => setEditing(false)} onSaved={(id) => { setEditing(false); setInvoiceId(id); }} /> :
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Alımlara dön</Button>
        <Button type="button" disabled={purchase.remainingLitres <= 0} onClick={() => setEditing(true)}>Tedarikçiye iade et</Button>
      </div>}
    <div className="space-y-2 border-t pt-3">
      <h3 className="text-sm font-semibold">İade faturaları</h3>
      {returns.isPending && <p role="status" className="text-sm">İadeler yükleniyor…</p>}
      {returns.isError && <p role="alert" className="text-sm text-destructive">İadeler yüklenemedi.</p>}
      {returns.data?.length === 0 && <p className="text-sm text-muted-foreground">Bu alım için iade kaydı yok.</p>}
      <ul className="divide-y">
        {returns.data?.map((entry) => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span>{date.format(new Date(entry.invoiceDate))} · {qty.format(entry.quantity)} {purchase.unit} · {money.format(entry.netAmount + entry.vatAmount)}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setInvoiceId(entry.id)}>Faturayı görüntüle</Button>
        </li>)}
      </ul>
    </div>
  </section>;
}

function ReturnEditor({ purchase, url, createRequestId, historyKey, onCancel, onSaved }: {
  purchase: Purchase; url: string; createRequestId: () => string; historyKey: string[];
  onCancel: () => void; onSaved: (id: string) => void;
}) {
  const [requestId] = useState(createRequestId);
  const units = useStockUnits();
  const step = units.data?.find((unit) => unit.code === purchase.unit)?.step;
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (form: FormData) => api.post(url, { requestId, quantity: form.get("quantity"), note: form.get("note") }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: historyKey }),
        queryClient.invalidateQueries({ queryKey: ["stock", "items"] }),
        queryClient.invalidateQueries({ queryKey: ["stock", "returns", purchase.id] }),
        queryClient.invalidateQueries({ queryKey: ["stock", "activity"] }),
      ]);
      onSaved(requestId);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step && !save.isPending) save.mutate(new FormData(event.currentTarget));
  }

  return <form onSubmit={submit}>
    <fieldset className="space-y-3" disabled={save.isPending}>
      <div className="space-y-2">
        <Label htmlFor="stock-return-quantity">İade miktarı ({purchase.unit})</Label>
        <Input id="stock-return-quantity" name="quantity" type="number" min={step} step={step} max={purchase.remainingLitres} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="stock-return-note">İade açıklaması</Label>
        <Input id="stock-return-note" name="note" maxLength={250} />
      </div>
      {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "İade kaydedilemedi.")}</p>}
      {units.isError && <p role="alert" className="text-sm text-destructive">Stok birimleri yüklenemedi.</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Vazgeç</Button>
        <Button type="submit" disabled={!step || purchase.remainingLitres <= 0}>{save.isPending ? "Kaydediliyor…" : "İadeyi kaydet"}</Button>
      </DialogFooter>
    </fieldset>
  </form>;
}

function ReturnInvoicePreview({ url, onClose }: { url: string; onClose: () => void }) {
  const invoice = useQuery({
    queryKey: ["stock", "return-invoice", url],
    queryFn: async ({ signal }) => (await api.get<ReturnInvoice>(url, { signal })).data,
  });
  if (invoice.isError) return <>
    <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(invoice.error, "İade faturası yüklenemedi.")}</p>
    <Button type="button" variant="outline" onClick={onClose}>İadelere dön</Button>
  </>;
  if (!invoice.data) return <p role="status">İade faturası yükleniyor…</p>;

  const { number, return: entry, purchase } = invoice.data;
  const details = [{ label: "Alım Belgesi", value: purchase.number }];
  if (purchase.supplierInvoiceNumber)
    details.push({ label: "Tedarikçi Fatura No", value: purchase.supplierInvoiceNumber });

  return <InvoicePreview onClose={onClose} invoice={{
    number, date: entry.invoiceDate, title: "Mal Alım İade Faturası",
    note: entry.note ? `Uygulama içi mal alım iade belgesi · ${entry.note}` : "Uygulama içi mal alım iade belgesi",
    seller: purchase.buyer ?? { name: "" },
    buyer: purchase.supplier ?? { name: purchase.supplierName },
    sellerLabel: "İade Eden", buyerLabel: "Tedarikçi", lineLabel: "Malzeme", details,
    vatRate: purchase.vatRate, vatIncluded: purchase.vatIncluded,
    netAmount: entry.netAmount, vatAmount: entry.vatAmount, total: entry.netAmount + entry.vatAmount,
    lines: [{ description: purchase.itemName, quantity: entry.quantity, unit: purchase.unit,
      netAmount: entry.netAmount, vatAmount: entry.vatAmount }],
  }} />;
}

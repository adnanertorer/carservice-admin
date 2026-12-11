import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ExistingPayment = { id: string; amount: number; date: string; description?: string };
type Collection = { due: number; collected: number; canCollect: boolean; existingPayments?: ExistingPayment[] };
type Account = { id: string; name: string };
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const businessDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });
const displayDate = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "Europe/Istanbul" });

export function ServiceCollection({ serviceId }: { serviceId: string }) {
  const url = "/cash/services/" + serviceId + "/collection";
  const [mode, setMode] = useState<"current" | "historical">();
  const query = useQuery({
    queryKey: ["cash-accounts", "service-collection", serviceId],
    queryFn: async ({ signal }) => (await api.get<Collection>(url, { signal })).data,
  });

  return (
    <section className="space-y-2 rounded-md border p-3">
      <h3 className="font-semibold">Servis tahsilatı</h3>
      {query.isPending && <p role="status" className="text-sm">Yükleniyor…</p>}
      {query.isError && <p role="alert" className="text-sm text-destructive">Tahsilat bilgisi yüklenemedi.</p>}
      {query.data && <div className="flex flex-wrap items-center gap-3 text-sm">
        <span>Tahsil edilen {money.format(query.data.collected)}</span>
        <span>Kalan {money.format(query.data.due)}</span>
        {query.data.canCollect && <>
          <Button type="button" size="sm" onClick={() => setMode("current")}>Tahsilat kaydet</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setMode("historical")}>Eski tahsilatı kasaya işle</Button>
        </>}
      </div>}
      {mode && query.data && <CollectionDialog url={url} collection={query.data} historical={mode === "historical"}
        onClose={() => setMode(undefined)} />}
    </section>
  );
}

function CollectionDialog({ url, collection, historical, onClose }: {
  url: string; collection: Collection; historical: boolean; onClose: () => void;
}) {
  const client = useQueryClient();
  const [paymentId, setPaymentId] = useState("");
  const payment = collection.existingPayments?.find((entry) => entry.id === paymentId);
  const due = collection.due;
  const [requestId] = useState(() => {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  });
  const accounts = useQuery({
    queryKey: ["cash-accounts", "accounts"],
    queryFn: async ({ signal }) => (await api.get<Account[]>("/cash/accounts", { signal })).data,
  });
  const save = useMutation({
    mutationFn: (data: FormData) => api.post(url, { requestId, cashAccountId: data.get("cashAccountId"),
      amount: payment?.amount ?? data.get("amount"), description: data.get("description"),
      paymentDate: payment ? businessDay.format(new Date(payment.date)) : data.get("paymentDate"),
      existingTransactionId: payment?.id }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["cash-accounts"] });
      onClose();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!save.isPending) save.mutate(new FormData(event.currentTarget));
  }

  return (
    <Dialog open onOpenChange={(next) => { if (!next && !save.isPending) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{historical ? "Eski servis tahsilatını kasaya işle" : "Servis tahsilatı kaydet"}</DialogTitle>
          <DialogDescription>Kalan servis borcu {money.format(due)}</DialogDescription></DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <fieldset disabled={save.isPending} className="space-y-3">
            {historical && <>
              <p className="text-sm text-muted-foreground">Açılış bakiyesine dahil edilmemiş tahsilatları kaydedin.</p>
              <div className="space-y-2"><Label htmlFor="existing-service-payment">Cari tahsilat</Label>
                <select id="existing-service-payment" value={paymentId} onChange={(event) => setPaymentId(event.currentTarget.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" required>
                  <option value="">Cari kayıt durumunu seçin</option>
                  <option value="new">Cari hesaba kaydedilmemiş</option>
                  {collection.existingPayments?.map((entry) => <option value={entry.id} key={entry.id}>
                    {displayDate.format(new Date(entry.date))} · {money.format(entry.amount)}{entry.description && " · " + entry.description}
                  </option>)}
                </select>
              </div>
              {payment ? <p className="text-sm">Mevcut cari tahsilat kasaya bağlanacak.</p> :
                <div className="space-y-2"><Label htmlFor="historical-service-date">Tahsilat tarihi</Label>
                  <Input id="historical-service-date" name="paymentDate" type="date" min="1900-01-01"
                    max={businessDay.format(new Date())} required />
                </div>}
            </>}
            <div className="space-y-2"><Label htmlFor="service-collection-account">Tahsilat kasası</Label>
              <select id="service-collection-account" name="cashAccountId" required
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Kasa seçin</option>
                {accounts.data?.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
              {accounts.data?.length === 0 && <p className="text-sm">Önce Kasalar bölümünde bir kasa tanımlayın.</p>}
              {accounts.isError && <p role="alert" className="text-sm text-destructive">Kasalar yüklenemedi.</p>}
            </div>
            <div className="space-y-2"><Label htmlFor="service-collection-amount">Tahsil edilen tutar (₺)</Label>
              {payment ? <Input id="service-collection-amount" value={payment.amount} readOnly />
                : <Input id="service-collection-amount" name="amount" type="number" min="0.01" max={due} step="0.01" defaultValue={due} required />}</div>
            <div className="space-y-2"><Label htmlFor="service-collection-note">Açıklama</Label>
              <Input id="service-collection-note" name="description" maxLength={250} /></div>
            {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Tahsilat kaydedilemedi.")}</p>}
            <DialogFooter><Button type="submit" disabled={!accounts.data?.length}>{save.isPending ? "Kaydediliyor…" : "Kaydet"}</Button></DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

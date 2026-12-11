import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Collection = { due: number; collected: number; canCollect: boolean };
type Account = { id: string; name: string };
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export function ServiceCollection({ serviceId }: { serviceId: string }) {
  const url = "/cash/services/" + serviceId + "/collection";
  const [open, setOpen] = useState(false);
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
        {query.data.canCollect && <Button type="button" size="sm" onClick={() => setOpen(true)}>Tahsilat kaydet</Button>}
      </div>}
      {open && query.data && <CollectionDialog url={url} due={query.data.due} onClose={() => setOpen(false)} />}
    </section>
  );
}

function CollectionDialog({ url, due, onClose }: { url: string; due: number; onClose: () => void }) {
  const client = useQueryClient();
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
      amount: data.get("amount"), description: data.get("description") }),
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
        <DialogHeader><DialogTitle>Servis tahsilatı kaydet</DialogTitle>
          <DialogDescription>Kalan servis borcu {money.format(due)}</DialogDescription></DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <fieldset disabled={save.isPending} className="space-y-3">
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
              <Input id="service-collection-amount" name="amount" type="number" min="0.01" max={due} step="0.01" defaultValue={due} required /></div>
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

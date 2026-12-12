import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import api, { getApiErrorMessage } from "@/core/api/axios";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import type { MainServiceModel } from "@/features/main-services/models/main-service-model";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const defaultVatRate = 20;
type InvoiceItem = { id: string; description: string; price: number };

export function CompleteServiceDialog({ service, onClose, onCompleted }: {
  service: MainServiceModel; onClose: () => void; onCompleted: (service: MainServiceModel) => void;
}) {
  const [choice, setChoice] = useState("");
  const [vatMode, setVatMode] = useState("");
  const [rates, setRates] = useState<Record<string, number>>({});
  const items = useQuery({
    queryKey: ["service-invoice-items", service.id],
    queryFn: async ({ signal }) => (await api.get<InvoiceItem[]>(`/mainservice/${service.id}/invoice-items`, { signal })).data,
    enabled: choice === "yes",
    staleTime: 0,
  });
  const ready = choice === "no" || (choice === "yes" && Boolean(vatMode) && items.isSuccess &&
    !items.isFetching && items.data.length > 0);
  const complete = useMutation({
    mutationFn: async () => {
      const { data } = await api.put<ISingleResponse<MainServiceModel>>("/mainservice", {
        ...service, mainServiceStatus: 2,
        invoice: choice === "yes" ? {
          vatIncluded: vatMode === "included",
          lines: items.data?.map((item) => ({ serviceItemId: item.id, vatRate: rates[item.id] ?? defaultVatRate })),
        } : null,
      });
      if (!data.succeeded || !data.data) throw new Error(data.errors?.[0] ?? "Servis tamamlanamadı.");
      return data.data;
    },
    onSuccess: onCompleted,
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ready && !complete.isPending) complete.mutate();
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !complete.isPending) onClose(); }}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Servisi tamamla</DialogTitle>
        <DialogDescription>Hizmet bedeli müşterinin cari hesabına işlenecek.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit}>
        <fieldset disabled={complete.isPending} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="service-invoice-choice">Müşteri için fatura oluşturulsun mu?</Label>
            <select id="service-invoice-choice" value={choice} onChange={(event) => setChoice(event.target.value)}
              required className={selectClass}>
              <option value="">Seçin</option><option value="yes">Evet</option><option value="no">Hayır</option>
            </select>
          </div>
          {choice === "yes" && <>
            <div className="space-y-2">
              <Label htmlFor="service-invoice-mode">Kayıtlı hizmet fiyatları</Label>
              <select id="service-invoice-mode" value={vatMode} onChange={(event) => setVatMode(event.target.value)}
                required className={selectClass}>
                <option value="">Seçin</option><option value="included">KDV dahil</option><option value="excluded">KDV hariç</option>
              </select>
            </div>
            {items.isPending && <p role="status" className="text-sm">Fatura kalemleri yükleniyor…</p>}
            {items.isError && <p role="alert" className="text-sm text-destructive">Fatura kalemleri yüklenemedi.</p>}
            {items.data?.length === 0 && <p className="text-sm">Fatura oluşturmak için en az bir hizmet kalemi gerekli.</p>}
            {Boolean(items.data?.length) && <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Kalemlerin KDV oranları</legend>
              <ul className="max-h-64 space-y-2 overflow-y-auto">
                {items.data?.map((item) => <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-3">
                  <div className="min-w-0">
                    <Label className="block break-words" htmlFor={`service-rate-${item.id}`}>
                      {item.description}<span className="sr-only"> KDV oranı</span>
                    </Label>
                    <p className="text-sm text-muted-foreground">{money.format(item.price)}</p>
                  </div>
                  <select id={`service-rate-${item.id}`} className={selectClass} value={rates[item.id] ?? defaultVatRate}
                    onChange={(event) => setRates((previous) => ({ ...previous, [item.id]: Number(event.target.value) }))}>
                    <option value="1">%1</option><option value="10">%10</option><option value="20">%20</option>
                  </select>
                </li>)}
              </ul>
            </fieldset>}
            {vatMode && <p className="text-sm text-muted-foreground">
              {vatMode === "included" ? "KDV mevcut tutarın içinden hesaplanır." : "KDV mevcut tutara eklenir."}
            </p>}
          </>}
          {complete.isError && <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">
              {getApiErrorMessage(complete.error, complete.error.message || "Servis tamamlanamadı.")}
            </p>
          </div>}
          {choice === "yes" && (items.isError || complete.isError) && <Button type="button" variant="outline" onClick={() => void items.refetch()}>
            Kalemleri yeniden yükle
          </Button>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Vazgeç</Button>
            <Button type="submit" disabled={!ready}>{complete.isPending ? "Kaydediliyor…" : "Servisi tamamla"}</Button>
          </DialogFooter>
        </fieldset>
      </form>
    </DialogContent>
  </Dialog>;
}

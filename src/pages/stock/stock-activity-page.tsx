import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Purchase = { id: string; material: string; unit: string; receivedAt: string; quantity: number;
  purchaseAmount: number; paidAmount: number | null; supplierName?: string; cashAccountName?: string };
type Usage = { id: string; mainServiceId: string; operation: string; material: string; plate?: string; operationDate: string;
  quantity: number; unit: string; saleAmount: number; purchaseCost: number | null; serviceStatus: number };
type Activity = { purchases: Purchase[]; usage: Usage[]; hasMorePurchases: boolean; hasMoreUsage: boolean;
  completedGrossMargin: number; uncostedCompletedUses: number };
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const units = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" });

export function StockActivityPage() {
  const [mode, setMode] = useState<"purchases" | "usage">("purchases");
  const [draft, setDraft] = useState({ from: "", to: "" });
  const [filters, setFilters] = useState(draft);
  const [page, setPage] = useState(1);
  const activity = useQuery({
    queryKey: ["stock", "activity", filters, page],
    queryFn: async ({ signal }) => (await api.get<Activity>("/stock/activity", { signal,
      params: { from: filters.from || undefined, to: filters.to || undefined, page } })).data,
  });
  const data = activity.data;
  const hasMore = mode === "purchases" ? data?.hasMorePurchases : data?.hasMoreUsage;

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters(draft);
    setPage(1);
  }

  return (
    <section className="space-y-4 p-2 md:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Stok hareketleri</h1>
        <Button asChild variant="outline"><Link to="/stock">Stoka dön</Link></Button>
      </header>
      <Card>
        <CardHeader><CardTitle>{mode === "purchases" ? "Malzeme alımları" : "Servis kullanımı ve brüt malzeme kârı"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant={mode === "purchases" ? "default" : "outline"} onClick={() => { setMode("purchases"); setPage(1); }}>Malzeme alımları</Button>
            <Button variant={mode === "usage" ? "default" : "outline"} onClick={() => { setMode("usage"); setPage(1); }}>Servis kullanımı ve kâr</Button>
          </div>
          <form onSubmit={apply} className="flex flex-wrap items-end gap-3">
            <div className="space-y-2"><Label htmlFor="stock-activity-from">Başlangıç</Label>
              <Input id="stock-activity-from" type="date" max={draft.to || undefined} value={draft.from}
                onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="stock-activity-to">Bitiş</Label>
              <Input id="stock-activity-to" type="date" min={draft.from || undefined} value={draft.to}
                onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></div>
            <Button type="submit" variant="outline">Filtrele</Button>
          </form>
          {activity.isPending && <p role="status" className="text-sm">Yükleniyor…</p>}
          {activity.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(activity.error, "Hareketler yüklenemedi.")}</p>}
          {data && !(mode === "purchases" ? data.purchases.length : data.usage.length) &&
            <p className="text-sm text-muted-foreground">Hareket bulunamadı.</p>}
          {mode === "purchases" && !!data?.purchases.length && (
            <div className="overflow-x-auto rounded-md border"><Table>
              <TableHeader><TableRow><TableHead>Tarih</TableHead><TableHead>Malzeme</TableHead><TableHead>Tedarikçi</TableHead>
                <TableHead>Miktar</TableHead><TableHead>Alış tutarı</TableHead><TableHead>Ödenen</TableHead><TableHead>Kasa</TableHead></TableRow></TableHeader>
              <TableBody>{data.purchases.map((row) => <TableRow key={row.id}>
                <TableCell>{date.format(new Date(row.receivedAt))}</TableCell><TableCell>{row.material}</TableCell>
                <TableCell>{row.supplierName ?? "—"}</TableCell><TableCell>{units.format(row.quantity)} {row.unit}</TableCell>
                <TableCell>{money.format(row.purchaseAmount)}</TableCell>
                <TableCell>{row.paidAmount == null ? "Kasa kaydı yok" : money.format(row.paidAmount)}</TableCell>
                <TableCell>{row.cashAccountName ?? "—"}</TableCell>
              </TableRow>)}</TableBody>
            </Table></div>
          )}
          {mode === "usage" && data && (
            <div className="space-y-1 rounded-md border p-3 text-sm">
              <p>Tamamlanan servislerde brüt malzeme kârı <strong>{money.format(data.completedGrossMargin)}</strong></p>
              <p className="text-muted-foreground">Malzeme satış tutarından alış maliyeti düşülür. Servis indirimi ve işçilik bu hesaba girmez.</p>
              {data.uncostedCompletedUses > 0 &&
                <p className="text-muted-foreground">Alış maliyeti eksik {data.uncostedCompletedUses} kullanım bu toplamın dışında.</p>}
            </div>
          )}
          {mode === "usage" && !!data?.usage.length && (
            <div className="overflow-x-auto rounded-md border"><Table>
              <TableHeader><TableRow><TableHead>Tarih</TableHead><TableHead>Servis</TableHead><TableHead>Malzeme</TableHead>
                <TableHead>Kullanılan</TableHead><TableHead>Satış tutarı</TableHead><TableHead>Alış maliyeti</TableHead>
                <TableHead>Brüt malzeme kârı</TableHead></TableRow></TableHeader>
              <TableBody>{data.usage.map((row) => <TableRow key={row.id}>
                <TableCell>{date.format(new Date(row.operationDate))}</TableCell>
                <TableCell><Link className="underline" to={"/main-services/" + row.mainServiceId + "/sub-services"}>
                  {[row.plate, row.operation].filter(Boolean).join(" · ")}</Link>
                  {row.serviceStatus === 3 && <p className="text-xs text-muted-foreground">İptal</p>}
                  {row.serviceStatus < 2 && <p className="text-xs text-muted-foreground">Servis açık</p>}</TableCell>
                <TableCell>{row.material}</TableCell><TableCell>{units.format(row.quantity)} {row.unit}</TableCell>
                <TableCell>{money.format(row.saleAmount)}</TableCell>
                <TableCell>{row.purchaseCost == null ? "—" : money.format(row.purchaseCost)}</TableCell>
                <TableCell>{row.purchaseCost == null || row.serviceStatus === 3 ? "—" : money.format(row.saleAmount - row.purchaseCost)}</TableCell>
              </TableRow>)}</TableBody>
            </Table></div>
          )}
          {(page > 1 || hasMore) && <nav aria-label="Stok hareketi sayfaları" className="flex items-center gap-2">
            <Button variant="outline" disabled={page <= 1 || activity.isFetching} onClick={() => setPage(page - 1)}>Önceki</Button>
            <span>{page}</span>
            <Button variant="outline" disabled={!hasMore || activity.isFetching} onClick={() => setPage(page + 1)}>Sonraki</Button>
          </nav>}
        </CardContent>
      </Card>
    </section>
  );
}

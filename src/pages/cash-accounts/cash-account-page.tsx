import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconCash, IconDownload, IconPlus } from "@tabler/icons-react";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type AccountType = 1 | 2;
type Account = { id: string; name: string; type: AccountType; balance: number; openingBalance: number | null; hasMovements: boolean };
type Movement = { id: string; accountName: string; amount: number; description: string; occurredAt: string; isOpeningBalance: boolean; kind: 0 | 1 | 2 | 3 };
type ReportRow = {
  cashAccountId: string; accountName: string; type: AccountType; openingBalance: number;
  openingEntry: number; deposits: number; serviceIncome: number; supplierRefunds: number; expenses: number; closingBalance: number; entryCount: number;
};
type Statement = { accounts: ReportRow[]; entries: Movement[]; hasMore: boolean };
type Filters = { accountId: string; from: string; to: string };
type MutationResult = { succeeded: boolean; message?: string };

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const currency = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const dateTime = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
const emptyFilters: Filters = { accountId: "", from: "", to: "" };

function typeName(type: AccountType) {
  return type === 1 ? "Nakit kasa" : "Banka hesabı";
}

function downloadReport(rows: ReportRow[], filters: Filters) {
  const amount = (value: number) => value.toFixed(2).replace(".", ",");
  const cell = (value: string | number) => {
    const input = String(value);
    const safe = typeof value === "string" && !/^-?\d+,\d\d$/.test(input) && /^[\s]*[=+\-@]/.test(input) ? "'" + input : input;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const data = [
    ["Kasa", "Kasa tipi", "Başlangıç tarihi", "Bitiş tarihi", "Önceki dönemden devreden (TL)", "Açılış kaydı (TL)",
      "Para girişi (TL)", "Servis tahsilatı (TL)", "Tedarikçi iade tahsilatı (TL)", "Stok gideri (TL)", "Kapanış bakiyesi (TL)", "Hareket sayısı"],
    ...rows.map((row) => [row.accountName, typeName(row.type), filters.from, filters.to,
      amount(row.openingBalance), amount(row.openingEntry), amount(row.deposits), amount(row.serviceIncome),
      amount(row.supplierRefunds), amount(row.expenses), amount(row.closingBalance), row.entryCount]),
  ].map((row) => row.map(cell).join(";")).join("\r\n");

  const url = URL.createObjectURL(new Blob(["\uFEFF", data], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "kasa-raporu.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function generateRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function CashAccountPage() {
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<"account" | "deposit" | null>(null);

  const accounts = useQuery({
    queryKey: ["cash-accounts", "accounts"],
    queryFn: async ({ signal }) => (await api.get<Account[]>("/cash/accounts", { signal })).data,
  });
  const statement = useQuery({
    queryKey: ["cash-accounts", "statement", filters, page],
    enabled: !!accounts.data?.length,
    queryFn: async ({ signal }) => (await api.get<Statement>("/cash/statement", {
      params: {
        accountId: filters.accountId || undefined, from: filters.from || undefined,
        to: filters.to || undefined, page,
      }, signal,
    })).data,
  });
  const accountList = accounts.data ?? [];
  const report = statement.data?.accounts ?? [];

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters(draft);
    setPage(1);
  }

  return (
    <section className="space-y-4 p-2 md:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl font-semibold"><IconCash aria-hidden /> Kasalar</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDialog("account")}><IconPlus /> Kasa tanımla</Button>
          <Button disabled={!accountList.length} onClick={() => setDialog("deposit")}><IconCash /> Kasaya para girişi</Button>
        </div>
      </header>
      <Card>
        <CardHeader><CardTitle>Kasa bakiyeleri</CardTitle></CardHeader>
        <CardContent>
          {accounts.isPending && <p role="status" className="text-sm text-muted-foreground">Kasalar yükleniyor…</p>}
          {accounts.isError && <p role="alert" className="text-sm text-destructive">Kasalar yüklenemedi.</p>}
          {accounts.data?.length === 0 && <p className="text-sm text-muted-foreground">Para girişi yapmak için bir kasa tanımlayın.</p>}
          {!!accountList.length && (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader><TableRow><TableHead>Kasa</TableHead><TableHead>Tip</TableHead>
                  <TableHead className="text-right">Açılış bakiyesi</TableHead>
                  <TableHead className="text-right">Güncel bakiye</TableHead></TableRow></TableHeader>
                <TableBody>
                  {accountList.map((account) => <TableRow key={account.id}>
                    <TableCell className="font-medium">{account.name}</TableCell>
                    <TableCell>{typeName(account.type)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {account.openingBalance == null ? "—" : currency.format(account.openingBalance)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(account.balance)}</TableCell>
                  </TableRow>)}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {!!accountList.length && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Kasa raporu</CardTitle>
              <Button variant="outline" size="sm" disabled={!report.length} onClick={() => downloadReport(report, filters)}>
                <IconDownload /> Raporu indir (CSV)
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={applyFilters} className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="space-y-2">
                <Label htmlFor="cash-filter-account">Kasa</Label>
                <select id="cash-filter-account" className={selectClass} value={draft.accountId}
                  onChange={(event) => setDraft({ ...draft, accountId: event.currentTarget.value })}>
                  <option value="">Tüm kasalar</option>
                  {accountList.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cash-filter-from">Başlangıç tarihi</Label>
                <Input id="cash-filter-from" type="date" min="1900-01-01" max={draft.to || undefined} value={draft.from}
                  onChange={(event) => setDraft({ ...draft, from: event.currentTarget.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cash-filter-to">Bitiş tarihi</Label>
                <Input id="cash-filter-to" type="date" min={draft.from || "1900-01-01"} value={draft.to}
                  onChange={(event) => setDraft({ ...draft, to: event.currentTarget.value })} />
              </div>
              <Button type="submit" variant="outline">Raporu getir</Button>
            </form>
            {statement.isPending && <p role="status" className="text-sm text-muted-foreground">Rapor yükleniyor…</p>}
            {statement.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(statement.error, "Kasa raporu yüklenemedi.")}</p>}
            {!!report.length && (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead>Kasa</TableHead><TableHead className="text-right">Devreden bakiye</TableHead>
                    <TableHead className="text-right">Açılış kaydı</TableHead>
                    <TableHead className="text-right">Para girişi</TableHead>
                    <TableHead className="text-right">Servis tahsilatı</TableHead>
                    <TableHead className="text-right">Tedarikçi iade tahsilatı</TableHead>
                    <TableHead className="text-right">Stok gideri</TableHead>
                    <TableHead className="text-right">Kapanış bakiyesi</TableHead>
                    <TableHead className="text-right">Hareket sayısı</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {report.map((row) => <TableRow key={row.cashAccountId}>
                      <TableCell className="font-medium">{row.accountName}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.openingBalance)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.openingEntry)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.deposits)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.serviceIncome)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.supplierRefunds)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.expenses)}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(row.closingBalance)}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.entryCount}</TableCell>
                    </TableRow>)}
                  </TableBody>
                </Table>
              </div>
            )}
            {statement.data && (
              <section className="space-y-3">
                <h2 className="font-semibold">Kasa hareketleri</h2>
                {!statement.data.entries.length && <p className="text-sm text-muted-foreground">Seçilen filtrelerde hareket bulunamadı.</p>}
                {!!statement.data.entries.length && (
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader><TableRow><TableHead>Tarih</TableHead><TableHead>Kasa</TableHead>
                        <TableHead>İşlem</TableHead><TableHead>Açıklama</TableHead><TableHead className="text-right">Tutar</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {statement.data.entries.map((entry) => <TableRow key={entry.id}>
                          <TableCell className="whitespace-nowrap">{dateTime.format(new Date(entry.occurredAt))}</TableCell>
                          <TableCell>{entry.accountName}</TableCell>
                          <TableCell>{entry.isOpeningBalance ? "Açılış bakiyesi" : ["Para girişi", "Stok alımı", "Servis tahsilatı", "Tedarikçi iade tahsilatı"][entry.kind]}</TableCell>
                          <TableCell className="min-w-40 whitespace-normal break-words">{entry.description}</TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">{currency.format(entry.kind === 1 ? -entry.amount : entry.amount)}</TableCell>
                        </TableRow>)}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {(page > 1 || statement.data.hasMore) && (
                  <nav aria-label="Kasa hareketi sayfaları" className="flex items-center justify-end gap-2">
                    <Button variant="outline" disabled={page === 1 || statement.isFetching} onClick={() => setPage(page - 1)}>Önceki</Button>
                    <span className="text-sm">{page}</span>
                    <Button variant="outline" disabled={!statement.data.hasMore || statement.isFetching} onClick={() => setPage(page + 1)}>Sonraki</Button>
                  </nav>
                )}
              </section>
            )}
          </CardContent>
        </Card>
      )}
      {dialog && <CashEntryDialog kind={dialog} accounts={accountList} selectedAccount={filters.accountId} onClose={() => setDialog(null)} />}
    </section>
  );
}

function CashEntryDialog({ kind, accounts, selectedAccount, onClose }: {
  kind: "account" | "deposit"; accounts: Account[]; selectedAccount: string; onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [requestId] = useState(generateRequestId);
  const isAccount = kind === "account";
  const [accountId, setAccountId] = useState(selectedAccount || (accounts.length === 1 ? accounts[0].id : ""));
  const isOpening = !isAccount && accounts.some((account) => account.id === accountId && !account.hasMovements);
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const payload = isAccount
        ? { name: String(form.get("name")).trim(), type: Number(form.get("type")) }
        : {
            cashAccountId: form.get("cashAccountId"), requestId,
            amount: String(form.get("amount")), description: String(form.get("description")).trim(),
          };

      const { data } = await api.post<MutationResult>(isAccount ? "/cash/accounts" : "/cash/deposits", payload);
      if (!data.succeeded) throw new Error(data.message ?? "Kayıt başarısız.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["cash-accounts"] });
      onClose();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!save.isPending) save.mutate(new FormData(event.currentTarget));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isAccount ? "Kasa tanımla" : isOpening ? "Açılış bakiyesi gir" : "Kasaya para girişi"}</DialogTitle>
          <DialogDescription>{isAccount ? "Kasa adını ve tipini seçin." : "Kasayı seçip giriş tutarını ve açıklamasını yazın."}</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <fieldset disabled={save.isPending} className="space-y-3">
            {isAccount ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="cash-account-name">Kasa adı</Label>
                  <Input id="cash-account-name" name="name" required maxLength={100} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cash-account-type">Kasa tipi</Label>
                  <select id="cash-account-type" name="type" className={selectClass} required>
                    <option value="1">Nakit kasa</option><option value="2">Banka hesabı</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="cash-entry-account">Kasa</Label>
                  <select id="cash-entry-account" name="cashAccountId" className={selectClass}
                    value={accountId} onChange={(event) => setAccountId(event.currentTarget.value)} required>
                    <option value="">Kasa seçin</option>
                    {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cash-entry-amount">Tutar (₺)</Label>
                  <Input id="cash-entry-amount" name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cash-entry-description">Açıklama</Label>
                  <textarea id="cash-entry-description" className="min-h-20 w-full rounded-md border border-input bg-background p-2 text-sm"
                    name="description" maxLength={500} required />
                </div>
              </>
            )}
            {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Kayıt tamamlanamadı.")}</p>}
            <DialogFooter><Button type="submit">{save.isPending ? "Kaydediliyor…" : "Kaydet"}</Button></DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

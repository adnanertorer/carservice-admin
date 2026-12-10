import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconBox, IconPencil, IconPlus } from "@tabler/icons-react";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { StockPurchaseDialog } from "./stock-purchase-dialog";

type Category = { id: string; name: string };
type Item = {
  id: string;
  categoryId: string;
  name: string;
  code?: string;
  brand?: string;
  unit: string;
  quantity: number;
  version: number;
  tracksPackages: boolean;
  supplierId: string | null;
  supplierName: string | null;
  purchaseUnitPrice: number | null;
  isSellable: boolean;
  saleUnitPrice: number | null;
};

type StockPage = { items: Item[]; hasMore: boolean };
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const units = ["adet", "takım", "litre", "kg", "metre"];
const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const quantityFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });

export function StockPage() {
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [itemEditor, setItemEditor] = useState<Item | "new" | null>(null);
  const [purchaseItem, setPurchaseItem] = useState<Item | null>(null);
  const [categoryEditor, setCategoryEditor] = useState<Category | "new" | null>(null);

  const categories = useQuery({
    queryKey: ["stock", "categories"],
    queryFn: async ({ signal }) => (await api.get<Category[]>("/stock/categories", { signal })).data,
  });
  const items = useQuery({
    queryKey: ["stock", "items", filter, term, page],
    queryFn: async ({ signal }) => (await api.get<StockPage>("/stock/items", {
      params: { categoryId: filter || undefined, q: term || undefined, page }, signal,
    })).data,
  });
  const categoryList = categories.data ?? [];
  const filterCategory = categoryList.find((category) => category.id === filter);

  return (
    <section className="space-y-4 p-2 md:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl font-semibold"><IconBox aria-hidden /> Stok</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCategoryEditor("new")}><IconPlus /> Kategori ekle</Button>
          <Button disabled={!categoryList.length} onClick={() => setItemEditor("new")}><IconPlus /> Malzeme ekle</Button>
        </div>
      </header>
      <Card>
        <CardHeader><CardTitle>Malzemeler</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="stock-category">Kategori</Label>
              <div className="flex gap-2">
                <select id="stock-category" className={selectClass} value={filter} onChange={(event) => {
                  setFilter(event.currentTarget.value);
                  setPage(1);
                }}>
                  <option value="">Tüm kategoriler</option>
                  {categoryList.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
                {filterCategory && (
                  <Button variant="outline" size="icon" aria-label="Kategori adını düzenle"
                    onClick={() => setCategoryEditor(filterCategory)}><IconPencil /></Button>
                )}
              </div>
            </div>
            <form className="space-y-2" onSubmit={(event) => {
              event.preventDefault();
              setTerm(search.trim());
              setPage(1);
            }}>
              <Label htmlFor="stock-search">Ad, kod veya marka</Label>
              <div className="flex gap-2">
                <Input id="stock-search" value={search} maxLength={150} onChange={(event) => setSearch(event.currentTarget.value)} />
                <Button variant="outline" type="submit">Ara</Button>
                {!!term && <Button variant="ghost" type="button" onClick={() => { setSearch(""); setTerm(""); setPage(1); }}>Temizle</Button>}
              </div>
            </form>
          </div>
          {(categories.isError || items.isError) && <p role="alert" className="text-sm text-destructive">Stok bilgileri yüklenemedi.</p>}
          {(items.isPending || categories.isPending) && <p role="status" className="text-sm text-muted-foreground">Yükleniyor…</p>}
          {items.data && !items.data.items.length && (
            <p className="rounded-md border p-6 text-center text-sm text-muted-foreground">
              {categories.isSuccess && !categoryList.length ? "Malzeme kaydetmek için önce bir kategori oluşturun." : "Malzeme bulunamadı."}
            </p>
          )}
          {!!items.data?.items.length && (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Malzeme</TableHead><TableHead>Kod</TableHead><TableHead>Marka</TableHead>
                  <TableHead>Kategori</TableHead><TableHead>Tedarikçi</TableHead>
                  <TableHead className="text-right">Eldeki miktar</TableHead>
                  <TableHead className="text-right">Birim alış fiyatı</TableHead>
                  <TableHead className="text-right">Birim satış fiyatı</TableHead>
                  <TableHead><span className="sr-only">İşlemler</span></TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {items.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.code || "—"}</TableCell>
                      <TableCell>{item.brand || "—"}</TableCell>
                      <TableCell>{categoryList.find((category) => category.id === item.categoryId)?.name ?? "—"}</TableCell>
                      <TableCell>{item.supplierName || "—"}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">{quantityFormat.format(item.quantity)} {item.unit}</TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {item.tracksPackages ? "Paket alımları" : item.purchaseUnitPrice == null ? "—" : money.format(item.purchaseUnitPrice)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {item.isSellable && item.saleUnitPrice != null ? money.format(item.saleUnitPrice) : "Satışa kapalı"}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.unit === "litre" && (
                          <Button variant="outline" size="sm" onClick={() => setPurchaseItem(item)}>Paket alımı</Button>
                        )}
                        <Button variant="ghost" size="icon" aria-label={item.name + " kaydını düzenle"}
                          onClick={() => setItemEditor(item)}><IconPencil /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {(page > 1 || items.data?.hasMore) && (
            <nav aria-label="Stok sayfaları" className="flex items-center justify-end gap-2">
              <Button variant="outline" disabled={page === 1 || items.isFetching} onClick={() => setPage(page - 1)}>Önceki</Button>
              <span className="text-sm">{page}</span>
              <Button variant="outline" disabled={!items.data?.hasMore || items.isFetching} onClick={() => setPage(page + 1)}>Sonraki</Button>
            </nav>
          )}
        </CardContent>
      </Card>
      {categoryEditor && <CategoryEditor category={categoryEditor === "new" ? null : categoryEditor} onClose={() => setCategoryEditor(null)} />}
      {purchaseItem && <StockPurchaseDialog product={purchaseItem} onClose={() => setPurchaseItem(null)} />}
      {itemEditor && <ItemEditor item={itemEditor === "new" ? null : itemEditor}
        categories={categoryList} initialCategory={filter} onClose={() => setItemEditor(null)} />}
    </section>
  );
}

function CategoryEditor({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (name: string) => category
      ? api.put("/stock/categories/" + category.id, { name })
      : api.post("/stock/categories", { name }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["stock", "categories"] });
      onClose();
    },
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{category ? "Kategori adını düzenle" : "Kategori ekle"}</DialogTitle>
          <DialogDescription>Stok malzemelerini gruplamak için bir kategori adı girin.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          save.mutate(String(data.get("name") ?? "").trim());
        }}>
          <div className="space-y-2">
            <Label htmlFor="stock-category-name">Kategori adı</Label>
            <Input id="stock-category-name" name="name" required maxLength={80} defaultValue={category?.name} />
          </div>
          {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Kategori kaydedilemedi.")}</p>}
          <DialogFooter><Button type="submit" disabled={save.isPending}>{save.isPending ? "Kaydediliyor…" : "Kaydet"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ItemEditor({ item, categories, initialCategory, onClose }: {
  item: Item | null; categories: Category[]; initialCategory: string; onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [unit, setUnit] = useState(item?.unit ?? "adet");
  const [isSellable, setIsSellable] = useState(item?.isSellable ?? false);
  const [supplierId, setSupplierId] = useState(item?.supplierId ?? "");
  const suppliers = useQuery({
    queryKey: ["stock", "suppliers"],
    queryFn: async ({ signal }) => (await api.get<Category[]>("/stock/suppliers", { signal })).data,
    staleTime: 0,
  });
  const save = useMutation({
    mutationFn: (payload: object) => item
      ? api.put("/stock/items/" + item.id, payload)
      : api.post("/stock/items", payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["stock", "items"] });
      onClose();
    },
  });
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const purchase = data.get("purchaseUnitPrice");
    save.mutate({
      categoryId: data.get("categoryId"), name: data.get("name"), code: data.get("code"),
      brand: data.get("brand"), unit, quantity: item?.tracksPackages ? item.quantity : Number(data.get("quantity")), version: item?.version,
      supplierId, purchaseUnitPrice: item?.tracksPackages ? item.purchaseUnitPrice : purchase ? Number(purchase) : null,
      isSellable, saleUnitPrice: isSellable ? Number(data.get("saleUnitPrice")) : null,
    });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? "Malzemeyi düzenle" : "Malzeme ekle"}</DialogTitle>
          <DialogDescription>Tedarikçiyi, stok miktarını ve birim fiyatları girin.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="stock-item-supplier">Tedarikçi</Label>
            <select id="stock-item-supplier" name="supplierId" className={selectClass} required
              disabled={suppliers.isPending || suppliers.isError} value={supplierId}
              onChange={(event) => setSupplierId(event.currentTarget.value)}>
              <option value="">Tedarikçi seçin</option>
              {suppliers.data?.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
            </select>
            {suppliers.isError && <p role="alert" className="text-sm text-destructive">Tedarikçiler yüklenemedi.</p>}
            {suppliers.data?.length === 0 && <Link className="text-sm underline" to="/suppliers">Önce tedarikçi ekleyin</Link>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="stock-item-name">Malzeme adı</Label>
            <Input id="stock-item-name" name="name" required maxLength={150} defaultValue={item?.name} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stock-item-category">Kategori</Label>
            <select id="stock-item-category" name="categoryId" className={selectClass} required
              defaultValue={item?.categoryId ?? (initialCategory || categories[0]?.id)}>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="stock-item-code">Parça kodu</Label>
              <Input id="stock-item-code" name="code" maxLength={60} defaultValue={item?.code} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock-item-brand">Marka</Label>
              <Input id="stock-item-brand" name="brand" maxLength={80} defaultValue={item?.brand} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock-item-quantity">Eldeki miktar</Label>
              <Input id="stock-item-quantity" name="quantity" type="number" required min={0} readOnly={item?.tracksPackages}
                step={unit === "adet" || unit === "takım" ? 1 : 0.001} defaultValue={item?.quantity ?? 0} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock-item-unit">Birim</Label>
              <select id="stock-item-unit" className={selectClass} value={unit} disabled={item?.tracksPackages} onChange={(event) => setUnit(event.currentTarget.value)}>
                {units.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
              </select>
            </div>
          </div>
          {!item?.tracksPackages && (
            <div className="space-y-2">
              <Label htmlFor="stock-item-purchase">Birim alış fiyatı (₺ / {unit})</Label>
              <Input id="stock-item-purchase" name="purchaseUnitPrice" type="number" required={unit !== "litre"} min={0}
                step={0.01} defaultValue={item?.purchaseUnitPrice ?? undefined} />
            </div>
          )}
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={isSellable} onChange={(event) => setIsSellable(event.currentTarget.checked)} />
            Satış yapılabilir
          </label>
          <div hidden={!isSellable} className="space-y-2">
            <Label htmlFor="stock-item-sale">Birim satış fiyatı (₺ / {unit})</Label>
            <Input id="stock-item-sale" name="saleUnitPrice" type="number" required={isSellable} disabled={!isSellable} min={0}
              step={0.01} defaultValue={item?.saleUnitPrice ?? undefined} />
          </div>
          {save.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(save.error, "Malzeme kaydedilemedi.")}</p>}
          <DialogFooter><Button type="submit" disabled={save.isPending || !suppliers.data?.length}>
            {save.isPending ? "Kaydediliyor…" : "Kaydet"}
          </Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

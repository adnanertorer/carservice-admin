import { useQuery } from "@tanstack/react-query";
import api, { getApiErrorMessage } from "@/core/api/axios";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InvoicePreview } from "@/components/invoice-preview";
import type { InvoiceParty } from "@/components/invoice-sheet";

type ServiceInvoice = {
  number: string; date: string; vehiclePlate?: string; seller: InvoiceParty; buyer: InvoiceParty;
  vatRate?: number | null; vatIncluded: boolean; netAmount: number; vatAmount: number; total: number;
  lines: { description: string; netAmount: number; vatAmount: number; vatRate?: number | null }[];
  vatTotals?: { vatRate: number; vatAmount: number }[];
};

export function ServiceInvoiceDialog({ serviceId, onClose }: { serviceId: string; onClose: () => void }) {
  const invoice = useQuery({
    queryKey: ["service-invoice", serviceId],
    queryFn: async ({ signal }) => (await api.get<ServiceInvoice>(`/mainservice/${serviceId}/invoice`, { signal })).data,
  });
  const document = invoice.data;

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
      <DialogHeader>
        <DialogTitle>Hizmet faturası</DialogTitle>
        <DialogDescription>Servis işlemlerinin fatura önizlemesi</DialogDescription>
      </DialogHeader>
      {invoice.isPending && <p role="status">Fatura yükleniyor…</p>}
      {invoice.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(invoice.error, "Fatura yüklenemedi.")}</p>}
      {document && <InvoicePreview onClose={onClose} invoice={{
        ...document, title: "Satış / Hizmet Faturası", note: "Uygulama içi hizmet belgesi",
        sellerLabel: "Satıcı", lineLabel: "Hizmet",
        details: document.vehiclePlate ? [{ label: "Araç Plakası", value: document.vehiclePlate }] : [],
        lines: document.lines.map((line) => ({ ...line, quantity: 1, unit: "hizmet" })),
      }} />}
    </DialogContent>
  </Dialog>;
}

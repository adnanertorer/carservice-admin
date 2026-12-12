import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { InvoiceSheet, type InvoiceSheetData } from "./invoice-sheet";
import invoiceStyles from "./invoice-sheet.css?inline";

export function InvoicePreview({ invoice, onClose }: { invoice: InvoiceSheetData; onClose: () => void }) {
  const content = useRef<HTMLDivElement>(null);
  const [printError, setPrintError] = useState(false);

  function printInvoice() {
    const sheet = content.current?.firstElementChild;
    if (!sheet) return;
    const page = window.open("", "_blank", "popup");
    setPrintError(!page);
    if (!page) return;
    page.opener = null;
    page.document.documentElement.lang = "tr";
    page.document.title = invoice.title + " " + invoice.number;
    const style = page.document.createElement("style");
    style.textContent = invoiceStyles;
    page.document.head.append(style);
    page.document.body.className = "purchase-invoice-print-body";
    page.document.body.append(page.document.importNode(sheet, true));
    page.focus();
    page.print();
  }

  return <div className="space-y-3">
    <style>{invoiceStyles}</style>
    <div className="overflow-x-auto">
      <div ref={content} className="min-w-[36rem]"><InvoiceSheet invoice={invoice} /></div>
    </div>
    <p className="text-sm text-muted-foreground">PDF için yazdırma penceresinde hedef olarak “PDF olarak kaydet”i seç.</p>
    {printError && <p role="alert" className="text-sm text-destructive">Yazdırmak için açılır pencerelere izin verin.</p>}
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onClose}>Kapat</Button>
      <Button type="button" onClick={printInvoice}>Yazdır veya PDF olarak kaydet</Button>
    </DialogFooter>
  </div>;
}

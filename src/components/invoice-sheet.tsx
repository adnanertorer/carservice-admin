export type InvoiceParty = {
  name: string; address?: string; district?: string; city?: string;
  taxOffice?: string; taxNumber?: string; phone?: string; email?: string;
};

export type InvoiceSheetData = {
  title: string; note: string; number: string; date: string; seller: InvoiceParty; buyer?: InvoiceParty;
  sellerLabel: string; buyerLabel?: string; lineLabel: string; details?: { label: string; value: string }[];
  showMaterials?: boolean;
  lines: { description: string; detail?: string; quantity: number; unit: string; netAmount: number; vatAmount: number;
    vatRate?: number | null; materialName?: string; materialQuantity?: string }[];
  netAmount: number; vatAmount: number; vatRate?: number | null; vatIncluded: boolean;
  total: number;
  vatTotals?: { vatRate: number; vatAmount: number }[];
};

const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const unitPrice = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 5 });
const quantity = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeZone: "UTC" });

function Party({ title, party }: { title: string; party: InvoiceParty }) {
  const location = [party.district, party.city].filter(Boolean).join(" / ");
  return <section className="purchase-invoice-party">
    <h3>{title}</h3>
    {party.name && <p><strong>{party.name}</strong></p>}
    {party.address && <p>{party.address}</p>}
    {location && <p>{location}</p>}
    {party.phone && <p>Tel. {party.phone}</p>}
    {party.email && <p>{party.email}</p>}
    {party.taxOffice && <p>Vergi dairesi {party.taxOffice}</p>}
    {party.taxNumber && <p>Vergi numarası {party.taxNumber}</p>}
  </section>;
}

export function InvoiceSheet({ invoice }: { invoice: InvoiceSheetData }) {
  const hasVat = invoice.vatRate != null || invoice.lines.some((line) => line.vatRate != null);
  const vatTotals = invoice.vatTotals?.length ? invoice.vatTotals : [{ vatRate: invoice.vatRate, vatAmount: invoice.vatAmount }];
  const widths = invoice.showMaterials ? [5, 16, 17, 11, 9, 11, 8, 10, 13] : [7, 27, 12, 16, 10, 12, 16];

  return <article className="purchase-invoice-sheet" aria-label={invoice.title}>
    <header className="purchase-invoice-header">
      <div className="purchase-invoice-parties">
        <Party title={invoice.sellerLabel} party={invoice.seller} />
        {invoice.buyer && <Party title={invoice.buyerLabel ?? "Alıcı"} party={invoice.buyer} />}
      </div>
      <div className="purchase-invoice-heading">
        <h2>{invoice.title}</h2>
        <table className="purchase-invoice-meta" aria-label="Fatura bilgileri">
          <tbody>
            <tr><th scope="row">Belge No</th><td className="purchase-invoice-number">{invoice.number}</td></tr>
            {invoice.details?.map((detail) =>
              <tr key={detail.label}><th scope="row">{detail.label}</th><td>{detail.value}</td></tr>)}
            <tr><th scope="row">Fatura Tarihi</th><td>{date.format(new Date(invoice.date))}</td></tr>
            {hasVat &&
              <tr><th scope="row">Girilen Fiyat</th><td>{invoice.vatIncluded ? "KDV dahil" : "KDV hariç"}</td></tr>}
          </tbody>
        </table>
      </div>
    </header>

    <table className="purchase-invoice-lines" aria-label="Fatura kalemleri">
      <colgroup>{widths.map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup>
      <thead><tr>
        <th scope="col">{invoice.showMaterials ? "No" : "Sıra No"}</th><th scope="col">{invoice.lineLabel}</th>
        {invoice.showMaterials && <><th scope="col">Malzeme</th><th scope="col">Malzeme Miktarı</th></>}
        <th scope="col">Miktar</th>
        <th scope="col">Birim Fiyat<br />(KDV Hariç)</th><th scope="col">KDV Oranı</th>
        <th scope="col">KDV Tutarı</th><th scope="col">{invoice.lineLabel} Tutarı</th>
      </tr></thead>
      <tbody>
        {invoice.lines.map((line, index) => {
          const rate = line.vatRate ?? invoice.vatRate;
          return <tr key={index}>
            <td>{index + 1}</td><td>{line.description}{line.detail && <small>{line.detail}</small>}</td>
            {invoice.showMaterials && <><td className="purchase-invoice-material">{line.materialName}</td>
              <td>{line.materialQuantity}</td></>}
            <td>{quantity.format(line.quantity)} {line.unit}</td>
            <td>{unitPrice.format(line.netAmount / line.quantity)}</td>
            <td>{rate == null ? "–" : `%${rate}`}</td>
            <td>{money.format(line.vatAmount)}</td><td>{money.format(line.netAmount)}</td>
          </tr>;
        })}
        {Array.from({ length: Math.max(0, 13 - invoice.lines.length) }, (_, row) => <tr key={row} aria-hidden="true">
          {widths.map((_, column) => <td key={column} />)}
        </tr>)}
      </tbody>
    </table>

    <table className="purchase-invoice-totals" aria-label="Fatura toplamları">
      <tbody>
        <tr><th scope="row">KDV Matrahı</th><td>{money.format(invoice.netAmount)}</td></tr>
        {vatTotals.map((total) => <tr key={total.vatRate ?? "vat"}>
          <th scope="row">Hesaplanan KDV{total.vatRate != null && ` (%${total.vatRate})`}</th>
          <td>{money.format(total.vatAmount)}</td>
        </tr>)}
        <tr><th scope="row">Vergiler Dahil Toplam</th><td>{money.format(invoice.total)}</td></tr>
      </tbody>
    </table>
    <footer className="purchase-invoice-note">{invoice.note}</footer>
  </article>;
}

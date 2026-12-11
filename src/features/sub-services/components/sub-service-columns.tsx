import type { ColumnDef } from "@tanstack/react-table";
import type { SubServiceModel } from "../models/sub-service-model";
import { SubServiceActions } from "./sub-service-actions";

export const SubServiceColumns = (
  onSubServiceUpdated?: () => Promise<void>,
  onDeleteRequest?: (item: SubServiceModel) => void,
  mainServiceStatus?: number
): ColumnDef<SubServiceModel>[] => [
  {
    accessorKey: "operation",
    header: "İşlem",
    cell: ({ row }) => row.getValue("operation"),
  },
  {
    id: "actions",
    header: "İşlemler",
    enableHiding: false,
    cell: ({ row }) => (
      <SubServiceActions subService={row.original} mainServiceStatus={mainServiceStatus}
        onSubServiceUpdated={onSubServiceUpdated} onDeleteRequest={onDeleteRequest} />
    ),
  },
  {
    accessorKey: "employee.name",
    header: "Personel",
    cell: ({ row }) => (
      <div className="capitalize">
        {row.original.companyRepresentativeName || [row.original.employee?.name, row.original.employee?.surname].filter(Boolean).join(" ")}
      </div>
    ),
  },
  {
    accessorKey: "operationDate",
    header: "İşlem Tarihi",
    cell: ({ row }) => {
      const dateValue = row.getValue("operationDate");
      const date =
        dateValue instanceof Date ? dateValue : new Date(dateValue as string);
      return date.toLocaleDateString("tr-TR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    },
  },
  {
    accessorKey: "description",
    header: "Açıklama",
    cell: ({ row }) => row.getValue("description"),
  },
  {
    accessorKey: "supplier.name",
    header: "Tedarikçi",
    cell: ({ row }) => (
      <div className="capitalize">{row.original.supplier?.name}</div>
    ),
  },
  {
    accessorKey: "material",
    header: "Malzeme",
    cell: ({ row }) => row.getValue("material"),
  },
  {
    accessorKey: "materialBrand",
    header: "Malzeme Markası",
    cell: ({ row }) => row.getValue("materialBrand"),
  },
  {
    accessorKey: "materialCost",
    header: "Malzeme Maliyeti",
    cell: ({ row }) => (
      <div>
        {row.original.materialCost}
        {row.original.stockPurchaseCost != null && (
          <p className="text-xs text-muted-foreground">Alış maliyeti {row.original.stockPurchaseCost.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}</p>
        )}
      </div>
    ),
  },
  {
    accessorKey: "discount",
    header: "İndirim",
    cell: ({ row }) => row.getValue("discount"),
  },
  {
    accessorKey: "cost",
    header: "Maliyet",
    cell: ({ row }) => row.getValue("cost"),
  },
];

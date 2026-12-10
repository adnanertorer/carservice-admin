import type { ColumnDef } from "@tanstack/react-table";
import { IconRowRemove } from "@tabler/icons-react";
import type { SubServiceModel } from "../models/sub-service-model";
import { EditSubServiceDrawer } from "./edit-subservice-drawer";

export const SubServiceColumns = (
  onSubServiceUpdated?: () => Promise<void>,
  onDeleteRequest?: (item: SubServiceModel) => void
): ColumnDef<SubServiceModel>[] => [
  {
    accessorKey: "operation",
    header: "İşlem",
    cell: ({ row }) => row.getValue("operation"),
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
  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => {
      const subService = row.original;
      return (
        <div className="flex items-center gap-6">
          {subService.mainService?.mainServiceStatus === 0 && (
          <>
          <EditSubServiceDrawer
            state={subService}
            onSubServiceUpdated={onSubServiceUpdated}
          ></EditSubServiceDrawer>
          <IconRowRemove
            onClick={() => onDeleteRequest?.(subService)}
          ></IconRowRemove>
          </>)}<></>
        </div>
      );
    },
  },
];

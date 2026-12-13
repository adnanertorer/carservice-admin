import type { ColumnDef } from "@tanstack/react-table";
import type { AccountTransactionModel } from "../models/account-transaction-model";
import { getTransactionType } from "@/core/enums/carServiceEnum";

export const TransactionColumns = (
): ColumnDef<AccountTransactionModel>[] => [
  {
    accessorKey: "ownerName",
    header: "Cari Hesap Sahibi",
    cell: ({ row }) => (
        row.getValue("ownerName")
    ),
  },
  {
    accessorKey: "transactionDate",
    header: "Hareket Tarihi",
    cell: ({ row }) => {
      const dateValue = row.getValue("transactionDate");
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
    accessorKey: "transactionType",
    header: "Hareket Türü",
    cell: ({ row }) => {
      return row.original.transactionType === 1 ? "Tahsilat" : getTransactionType(row.original.transactionType).label;
    },
  },
  {
    accessorKey: "referenceNumber",
    header: "Referans İşlem No",
    cell: ({ row }) => <span className="break-all">{row.original.referenceNumber ?? "—"}</span>,
  },
  {
    accessorKey: "description",
    header: "Açıklama",
    cell: ({ row }) => row.getValue("description"),
  },
  {
    accessorKey: "claim",
    header: "Alacak",
    cell: ({ row }) => (
      row.getValue("claim")
    ),
  },
  {
    accessorKey: "debt",
    header: "Borç",
    cell: ({ row }) => (
      row.getValue("debt")
    ),
  },
  {
    accessorKey: "balance",
    header: "Bakiye",
    cell: ({ row }) => row.getValue("balance"),
  },
];

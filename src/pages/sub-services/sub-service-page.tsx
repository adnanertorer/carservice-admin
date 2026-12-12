"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type {
  ColumnFiltersState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";

import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { GenericService } from "@/core/services/GenericService";
import { TableHeaders } from "@/components/table-header";
import { Pagination } from "@/components/pagination";
import type { SubServiceModel } from "@/features/sub-services/models/sub-service-model";
import { SubServiceColumns } from "@/features/sub-services/components/sub-service-columns";
import { useParams } from "react-router-dom";
import { CreateSubServiceDrawer } from "@/features/sub-services/components/create-subservice-drawer";
import api from "@/core/api/axios";
import type { MainResponse } from "@/core/api/responses/PaginatedResponse";
import type { MainServiceModel } from "@/features/main-services/models/main-service-model";
import { useEffect, useMemo, useState } from "react";
import type { SubTotalModel } from "@/features/sub-services/models/sub-total-model";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { Button } from "@/components/ui/button";
import { toast } from "react-toastify";
import { ConfirmDialogShadCn } from "@/core/components/dialogs/alert-dialog";
import { ServiceCollection } from "./service-collection";
import { CompleteServiceDialog } from "./complete-service-dialog";
import { ServiceInvoiceDialog } from "./service-invoice-dialog";
import { SubServiceCard } from "@/features/sub-services/components/sub-service-card";

export function SubServicePage() {
  const data: SubServiceModel[] = [];
  const queryClient = useQueryClient();

  const { id } = useParams<{ id: string }>(); //url den id yi al

  const [mainService, setMainService] = useState<MainServiceModel | null>(null);
  const [subTotal, setSubTotal] = useState<SubTotalModel | null>(null);
  const [completionOpen, setCompletionOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  //table column fonksiyonellikleri
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState({});

  //satırlardan gelen secili kayitı silmek için
  const [selectedForDelete, setSelectedForDelete] =
    useState<SubServiceModel | null>(null);

  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(true);
  }, [selectedForDelete]);

  const closeDialog = () => {
    setSelectedForDelete(null);
    setOpen(false);
  };

  //sub service verileri
  const [subServices, setSubServices] = useState<SubServiceModel[]>(data);
  //sub service api servisi
  const subServiceApiService = useMemo(
    () => new GenericService<SubServiceModel>("subservice"),
    []
  );
  //main service api servisi
  const mainServiceApiService = useMemo(
    () => new GenericService<MainServiceModel>("mainservice"),
    []
  );

  const getTotals = React.useCallback(async () => {
    if (!id) {
      console.error("Main service ID is not provided.");
      return;
    }
    api
      .get<ISingleResponse<SubTotalModel>>(`mainservice/sub-totals/${id}`)
      .then((res) => {
        if (res.data.succeeded) {
          setSubTotal(res.data.data ?? null);
        } else {
          console.error("Failed to fetch sub total data.");
        }
      });
  }, [id]);

  useEffect(() => {
    getTotals();
  }, [getTotals, id, queryClient]);

  useEffect(() => {
    if (!id) {
      console.error("Main service ID is not provided.");
      return;
    }
    mainServiceApiService
      .getById(id)
      .then((res) => {
        if (res.succeeded && res.data) {
          setMainService(res.data);
        } else {
          console.error("Failed to fetch main service data.");
        }
      })
      .catch((error) => {
        console.error("Error fetching main service data:", error);
      });
  }, [id, mainServiceApiService]);

  const fetchSubServices = React.useCallback(async () => {
    const res = await api.get<MainResponse<SubServiceModel>>(
      `subservice/list/?pageIndex=0&pageSize=50&isAllItems=false&mainServiceId=${id}`
    );
    if (res.data.succeeded && res.data.data?.items) {
      setSubServices(res.data.data?.items);
      void queryClient.invalidateQueries({ queryKey: ["stock"] });
      getTotals();
    }
  }, [getTotals, id, queryClient]);

  const onCompleted = (service: MainServiceModel) => {
    setMainService(service);
    setCompletionOpen(false);
    setInvoiceOpen(Boolean(service.hasInvoice));
    toast.success(service.hasInvoice ? "Servis tamamlandı, fatura oluşturuldu." : "Servis tamamlandı.");
    void queryClient.invalidateQueries({ queryKey: ["cash-accounts"] });
    void fetchSubServices();
  };

  const subServiceColumns = useMemo(
    () =>
      SubServiceColumns(fetchSubServices, (item) => {
        setSelectedForDelete(item);
      }, mainService?.mainServiceStatus),
    [fetchSubServices, mainService?.mainServiceStatus]
  );

  useEffect(() => {
    fetchSubServices();
  }, [fetchSubServices]);

  const table = useReactTable<SubServiceModel>({
    data: subServices,
    columns: subServiceColumns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
  });

  return (
    <div className="w-full rounded-md border">
      {mainService && (
        <div className="p-4 border-b">
          <h4 className="text-lg font-semibold">
            {mainService.vehicle?.plate} {mainService.vehicle?.brand}
            {mainService.vehicle?.model} Servis Kartı Detayları
          </h4>
          <p style={{ fontSize: "small" }}>{mainService.description}</p>
          <p style={{ fontSize: "small" }}>
            Servis Durumu:{" "}
            {mainService.mainServiceStatus == 0
              ? "Açık"
              : mainService.mainServiceStatus == 1
              ? "Hazırlanıyor"
              : mainService.mainServiceStatus == 2
              ? "Tamamlandı"
              : mainService.mainServiceStatus == 3
              ? "İptal Edildi"
              : null}
          </p>
        </div>
      )}
      <div className="p-2">
        {mainService && mainService.mainServiceStatus === 0 && (
          <CreateSubServiceDrawer
            key={id}
            onSubServiceCreated={fetchSubServices}
            mainServiceId={id ?? ""}
          />
        )}
      </div>
      <div className="hidden md:block rounded-md border mt-4">
        <Table>
          <TableHeaders table={table} />
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={subServiceColumns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {/* Mobil Card Görünümü */}
      <div className="md:hidden mt-4">
        {subServices.length > 0 ? (
          <div className="space-y-3">
            {subServices.map((subService) => (
              <SubServiceCard
                mainServiceStatus={mainService?.mainServiceStatus}
                onSubServiceUpdated={fetchSubServices}
                onDeleteRequest={(item) => {
                  setSelectedForDelete(item);
                  setOpen(true);
                }}
                key={subService.id}
                subService={subService}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            Kayıt bulunamadı.
          </div>
        )}
      </div>
      <Pagination table={table} />
      {mainService && (
        <>
          <div className="p-4 border-b ml-4 mr-4" style={{ float: "left" }}>
            {mainService.mainServiceStatus <= 1 && (
              <p style={{ fontSize: "small" }}>
                İşlemler bittiğinde servisi tamamlayarak hizmet bedelini cari hesaba işleyebilirsin.
              </p>
            )}
          </div>
          <div className="p-4 border-b ml-4 mr-4" style={{ float: "right" }}>
            <p style={{ fontSize: "small" }}>
              Toplam Malzeme Maliyeti: {subTotal?.totalMaterialCost}
            </p>
            <p style={{ fontSize: "small" }}>
              Toplam İndirim: {subTotal?.totalDiscount}
            </p>
            <p style={{ fontSize: "small" }}>
              Toplam Maliyet: {subTotal?.totalCost}
            </p>
            <p style={{ fontSize: "small" }}>
              {mainService.hasInvoice ? "Fatura toplamı: " + new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(mainService.cost) : "Toplam Tutar: " + (subTotal?.totalPrice ?? "—")}
            </p>
            {mainService.mainServiceStatus <= 1 && (
              <Button
                className="mt-10"
                style={{ float: "right" }}
                onClick={() => setCompletionOpen(true)}
              >
                Servisi tamamla
              </Button>
            )}
            {mainService.hasInvoice && <Button className="mt-3" variant="outline" onClick={() => setInvoiceOpen(true)}>
              Faturayı görüntüle
            </Button>}
          </div>
        </>
      )}
      {id && mainService?.mainServiceStatus === 2 && <div className="clear-both p-4"><ServiceCollection serviceId={id} /></div>}
      {mainService && completionOpen && <CompleteServiceDialog service={mainService}
        onClose={() => setCompletionOpen(false)} onCompleted={onCompleted} />}
      {id && invoiceOpen && <ServiceInvoiceDialog serviceId={id} onClose={() => setInvoiceOpen(false)} />}
      {selectedForDelete && (
        <ConfirmDialogShadCn
          open={open}
          title={`${selectedForDelete.operation} Alt Hizmet Silme`}
          description={`Bu alt hizmeti silmek istediğinize emin misiniz?`}
          actionText="Evet"
          cancelText="Hayır"
          onCancel={closeDialog}
          onConfirm={async () => {
            const response = await subServiceApiService.remove(
              selectedForDelete.id!
            );
            if (response.succeeded) {
              toast.success("Kayıt silindi!");
              fetchSubServices();
            } else {
              toast.error(
                response.errors?.[0] || "Kayıt silinirken bir hata oluştu!"
              );
            }
            setSelectedForDelete(null);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

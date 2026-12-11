import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { IconTrash } from "@tabler/icons-react";
import { toast } from "react-toastify";
import api, { getApiErrorMessage } from "@/core/api/axios";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { SubServiceModel } from "../models/sub-service-model";
import { EditSubServiceDrawer } from "./edit-subservice-drawer";

export type SubServiceActionsProps = {
  subService: SubServiceModel;
  mainServiceStatus?: number;
  onSubServiceUpdated?: () => Promise<void>;
  onDeleteRequest?: (item: SubServiceModel) => void;
};

export function SubServiceActions({ subService, mainServiceStatus, onSubServiceUpdated, onDeleteRequest }: SubServiceActionsProps) {
  const status = mainServiceStatus ?? subService.mainService?.mainServiceStatus;
  const canEdit = status === 0 || status === 1;
  const canDeduct = status === 2 && !!subService.id && !!subService.stockItemId &&
    !!subService.stockUnit && subService.stockUnit !== "litre" &&
    (subService.stockQuantity ?? 0) > 0 && subService.stockPurchaseCost == null;

  if (!canEdit && !canDeduct) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canEdit && <EditSubServiceDrawer state={subService} onSubServiceUpdated={onSubServiceUpdated} />}
      {status === 0 && onDeleteRequest && (
        <Button type="button" size="icon" variant="ghost" aria-label="Alt servisi sil" onClick={() => onDeleteRequest(subService)}>
          <IconTrash />
        </Button>
      )}
      {canDeduct && <DeductStockButton subService={subService} onSuccess={onSubServiceUpdated} />}
    </div>
  );
}

function DeductStockButton({ subService, onSuccess }: { subService: SubServiceModel; onSuccess?: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const deduct = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<ISingleResponse<string>>("/subservice/" + subService.id + "/deduct-stock");
      if (!data.succeeded) throw new Error(data.errors?.[0] ?? "Stok güncellenemedi.");
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Kullanılan malzeme stoktan düşüldü.");
      void onSuccess?.();
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => {
      if (!deduct.isPending) {
        deduct.reset();
        setOpen(nextOpen);
      }
    }}>
      <AlertDialogTrigger asChild><Button type="button" variant="outline" size="sm">Stoktan düş</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Kullanılan malzemeyi stoktan düş</AlertDialogTitle>
          <AlertDialogDescription>
            {subService.material} · {subService.stockQuantity} {subService.stockUnit}. Miktarı daha önce elle düşmediyseniz devam edin.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {deduct.isError && (
          <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(deduct.error, "Stok güncellenemedi.")}</p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deduct.isPending}>Vazgeç</AlertDialogCancel>
          <Button type="button" disabled={deduct.isPending} onClick={() => deduct.mutate()}>
            {deduct.isPending ? "Kaydediliyor…" : "Stoktan düş"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

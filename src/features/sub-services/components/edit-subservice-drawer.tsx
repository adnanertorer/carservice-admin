"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { IconEdit } from "@tabler/icons-react";
import { toast } from "react-toastify";
import api, { getApiErrorMessage } from "@/core/api/axios";
import type { ISingleResponse } from "@/core/api/responses/ISingleResponse";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { SubServiceModel } from "../models/sub-service-model";
import { EditSubServiceForm } from "../forms/edit-subservice-form";

export function EditSubServiceDrawer({ state, onSubServiceUpdated }: {
  state: SubServiceModel;
  onSubServiceUpdated?: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: async (model: SubServiceModel) => {
      const { data } = await api.put<ISingleResponse<SubServiceModel>>("/subservice", model);
      if (!data.succeeded) throw new Error(data.errors?.[0] ?? "Alt servis kaydedilemedi.");
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Alt servis güncellendi.");
      void onSubServiceUpdated?.();
    },
  });

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => {
      if (save.isPending) return;
      save.reset();
      setOpen(nextOpen);
    }}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="sm"><IconEdit /> Düzenle</Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Alt servisi düzenle</SheetTitle>
          <SheetDescription>İşlem bilgilerini ve kullanılan malzemeyi güncelleyin.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          {save.isError && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {getApiErrorMessage(save.error, "Alt servis kaydedilemedi.")}
            </p>
          )}
          <fieldset disabled={save.isPending} aria-busy={save.isPending}>
            <EditSubServiceForm onSubmit={(model) => { save.mutate(model); }} state={state} />
          </fieldset>
        </div>
      </SheetContent>
    </Sheet>
  );
}

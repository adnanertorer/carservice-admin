"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { mainServiceSchema } from "../schemas/main-service-schema";
import type { MainServiceModel } from "../models/main-service-model";
import { GenericService } from "@/core/services/GenericService";
import type { CustomerVehicleModel } from "@/features/customer-vehicles/models/customer-vehicle-model";
import { useEffect, useState, useMemo } from "react";
import { toServiceDateInput } from "../service-date";
import type { IEditMainServiceProps } from "../props/edit-main-service-props";

export function EditMainServiceForm({
  className,
  onSubmit,
  model,
  ...props
}: IEditMainServiceProps & Omit<React.ComponentProps<"div">, "onSubmit">) {
  const [vehicle, setVehicle] = useState<CustomerVehicleModel | null>(null);

  const form = useForm<z.infer<typeof mainServiceSchema>>({
    resolver: zodResolver(mainServiceSchema),
    defaultValues: {
      cost: model.cost || 0,
      description: model.description || "",
      id: model.id || "",
      serviceDate: toServiceDateInput(model.serviceDate),
      mainServiceStatus: model.mainServiceStatus || 0,
      vehicleId: model.vehicleId || "",
      kilometer: model.kilometer || 0,
    },
  });

  const vehicleService = useMemo(
    () => new GenericService<CustomerVehicleModel>("vehicle"),
    []
  );

  useEffect(() => {
    async function fetchVehicle() {
      if (model.vehicleId) {
        const response = await vehicleService.getById(model.vehicleId);
        if (response.data) {
          setVehicle(response.data);
        }
      }
    }
    fetchVehicle();
  }, [model.vehicleId, vehicleService]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const values = form.getValues();
    onSubmit({ ...values, serviceDate: new Date(values.serviceDate + "T00:00:00Z") } as MainServiceModel);
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <h4 className="font-bold">
        {vehicle?.brand} {vehicle?.model} {vehicle?.plate} Servis Oluştur
      </h4>
      <Form {...form}>
        <form className="space-y-8 text-sm" onSubmit={handleSubmit}>
          <FormField
            control={form.control}
            name="serviceDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Servis Tarihi</FormLabel>
                <FormControl>
                  <Input {...field} type="date" required />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="kilometer"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Kilometre</FormLabel>
                <FormControl>
                  <Input type="number" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>İşlem Kartı Açıklaması</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <Button type="submit">Güncelle</Button>
        </form>
      </Form>
    </div>
  );
}

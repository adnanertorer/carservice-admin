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
import { GenericService } from "@/core/services/GenericService";
import { useEffect, useState, useMemo } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ChevronDownIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PartsCatalogPicker } from "./parts-catalog-picker";
import { StockMaterialPicker } from "./stock-material-picker";
import { manualMaterialId, validStockQuantity, type StockMaterial } from "./stock-material";
import { useStockUnits } from "@/features/stock/stock-units";
import { subServiceSchema } from "../schemas/sub-service-schema";
import type { SubServiceModel } from "../models/sub-service-model";
import type { EmployeeModel } from "@/features/employees/models/employee-model";
import type { IEditSubServiceProps } from "../props/edit-sub-service-props";

export function EditSubServiceForm({
  className,
  onSubmit,
  state,
  ...props
}: IEditSubServiceProps & Omit<React.ComponentProps<"div">, "onSubmit">) {
  const [employees, setEmployees] = useState<EmployeeModel[]>([]);
  const [open, setOpen] = useState(false);
  const [stockMaterial, setStockMaterial] = useState<StockMaterial | null>(() =>
    state.stockItemId && state.stockUnit && state.stockSaleUnitPrice != null
      ? { id: state.stockItemId, name: state.material ?? "Stok malzemesi", unit: state.stockUnit,
          unitPrice: state.stockSaleUnitPrice, quantity: String(state.stockQuantity ?? 1) }
      : null);
  const [stockError, setStockError] = useState<string>();
  const units = useStockUnits();
  const [deductExistingStock, setDeductExistingStock] = useState(false);
  const canDeductExistingStock = !!stockMaterial && stockMaterial.id === state.stockItemId &&
    stockMaterial.unit !== "litre" && state.stockPurchaseCost == null;

  const form = useForm<z.infer<typeof subServiceSchema>>({
    resolver: zodResolver(subServiceSchema),
    defaultValues: {
      cost: state.cost || 0,
      description: state.description || "",
      operationDate: state.operationDate || new Date(),
      mainServiceId: state.mainServiceId || "",
      discount: state.discount || 0,
      employeeId: state.employeeId || null,
      id: state.id,
      material: state.material || "",
      materialBrand: state.materialBrand || "",
      operation: state.operation || "",
      materialCost: state.materialCost || 0, 
    },
  });

  const employeeService = useMemo(
    () => new GenericService<EmployeeModel>("employee"),
    []
  );

  //get employees
  useEffect(() => {
    async function fetchEmployees() {
      const response = await employeeService.getByFilter(
        undefined,
        undefined,
        0,
        99,
        "",
        true
      );
      if (response.data?.items) {
        setEmployees(response.data.items);
      }
    }
    fetchEmployees();
  }, [employeeService]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stockMaterial && !validStockQuantity(stockMaterial, units.data)) {
      setStockError("Malzemenin birimine uygun bir miktar girin.");
      return;
    }
    onSubmit({
      ...form.getValues(),
      stockItemId: stockMaterial?.id ?? manualMaterialId,
      stockQuantity: stockMaterial ? Number(stockMaterial.quantity) : undefined,
      stockUsageUnit: stockMaterial?.usageUnit,
      deductExistingStock: canDeductExistingStock && deductExistingStock,
    } as SubServiceModel);
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Form {...form}>
        <form className="space-y-8" onSubmit={handleSubmit}>
          <FormField
            control={form.control}
            name="operation"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Yapılan İşlem</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="operationDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>İşlem Tarihi</FormLabel>
                <FormControl>
                  <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        id="date-picker"
                        className="w-60 justify-between font-normal"
                      >
                        {field.value
                          ? new Date(field.value).toLocaleDateString("tr-TR") +
                            " " +
                            new Date(field.value).toLocaleTimeString("tr-TR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Tarih ve saat seçiniz"}
                        <ChevronDownIcon />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="w-auto overflow-hidden p-0"
                      align="start"
                    >
                      <div className="p-3">
                        <Calendar
                          mode="single"
                          selected={
                            field.value ? new Date(field.value) : undefined
                          }
                          captionLayout="dropdown"
                          onSelect={(date) => {
                            if (date) {
                              // Mevcut saat ve dakikayı koru
                              const currentDate = field.value
                                ? new Date(field.value)
                                : new Date();
                              date.setHours(currentDate.getHours());
                              date.setMinutes(currentDate.getMinutes());
                              field.onChange(date);
                            }
                          }}
                        />
                        <div className="border-t pt-3 space-y-2">
                          <div className="text-sm font-medium">Saat Seçimi</div>
                          <div className="flex gap-2">
                            <Select
                              value={
                                field.value
                                  ? new Date(field.value).getHours().toString()
                                  : "9"
                              }
                              onValueChange={(hour) => {
                                const currentDate = field.value
                                  ? new Date(field.value)
                                  : new Date();
                                currentDate.setHours(parseInt(hour));
                                field.onChange(currentDate);
                              }}
                            >
                              <SelectTrigger className="w-20">
                                <SelectValue placeholder="Saat" />
                              </SelectTrigger>
                              <SelectContent>
                                {Array.from({ length: 24 }, (_, i) => (
                                  <SelectItem key={i} value={i.toString()}>
                                    {i.toString().padStart(2, "0")}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={
                                field.value
                                  ? new Date(field.value)
                                      .getMinutes()
                                      .toString()
                                  : "0"
                              }
                              onValueChange={(minute) => {
                                const currentDate = field.value
                                  ? new Date(field.value)
                                  : new Date();
                                currentDate.setMinutes(parseInt(minute));
                                field.onChange(currentDate);
                              }}
                            >
                              <SelectTrigger className="w-20">
                                <SelectValue placeholder="Dakika" />
                              </SelectTrigger>
                              <SelectContent>
                                {Array.from(
                                  { length: 4 },
                                  (_, i) => i * 15
                                ).map((minute) => (
                                  <SelectItem
                                    key={minute}
                                    value={minute.toString()}
                                  >
                                    {minute.toString().padStart(2, "0")}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => setOpen(false)}
                          >
                            Tamam
                          </Button>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="employeeId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Personel</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(value === "company-representative" ? null : value)}
                  value={field.value || "company-representative"}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Bir personel seçiniz" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="company-representative">Şirket yetkilisi</SelectItem>
                    {state.employeeId && !employees.some((employee) => employee.id === state.employeeId) && (
                      <SelectItem value={state.employeeId}>{[state.employee?.name, state.employee?.surname].filter(Boolean).join(" ") || "Kayıtlı personel"}</SelectItem>
                    )}
                    {employees.map((val) => {
                      return (
                        <SelectItem key={val.id} value={val.id}>
                          {val.name} {val.surname}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Açıklama</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <StockMaterialPicker value={stockMaterial} error={stockError} onChange={(material) => {
            if (!material) {
              form.setValue("material", "");
              form.setValue("materialBrand", "");
              form.setValue("materialCost", 0);
            }
            setStockError(undefined);
            setStockMaterial(material);
          }} />
          {canDeductExistingStock && (
            <label className="flex items-start gap-2 text-sm">
              <input className="mt-1" type="checkbox" checked={deductExistingStock}
                onChange={(event) => setDeductExistingStock(event.currentTarget.checked)} />
              <span>Bu kullanımı stoktan düş
                <span className="block text-muted-foreground">Miktarı daha önce elle düşmediyseniz işaretleyin.</span>
              </span>
            </label>
          )}
          {!stockMaterial && (
            <div className="space-y-8">
              <PartsCatalogPicker
                mainServiceId={state.mainServiceId}
                onSelect={(part) => {
                  form.setValue("material", part.name ? `${part.name} · ${part.articleNumber}`.slice(0, 250) : part.articleNumber.slice(0, 250), { shouldDirty: true });
                  form.setValue("materialBrand", (part.brand ?? "").slice(0, 250), { shouldDirty: true });
                }}
              />
              <FormField
                control={form.control}
                name="material"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kullanılan Malzeme</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="materialBrand"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kullanılan Malzeme Markası</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="materialCost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kullanılan Malzeme Maliyeti</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
          <FormField
            control={form.control}
            name="discount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>İndirim</FormLabel>
                <FormControl>
                  <Input type="number" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="cost"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tutar</FormLabel>
                <FormControl>
                  <Input type="number" {...field} />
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

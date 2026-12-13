import type { StockUnitDefinition } from "@/features/stock/stock-units";

export const manualMaterialId = "00000000-0000-0000-0000-000000000000";

export type StockMaterial = {
  id: string;
  name: string;
  unit: string;
  unitPrice: number;
  quantity: string;
  usageUnit?: string;
};

export function validStockQuantity(material: StockMaterial, units: StockUnitDefinition[] | undefined) {
  const unit = units?.find((entry) => entry.code === (material.usageUnit ?? material.unit) && entry.baseCode === material.unit);
  const amount = Number(material.quantity);
  if (!unit || !/^(?:\d+|\d*\.\d+)$/.test(material.quantity) || !Number.isFinite(amount) ||
      amount <= 0 || amount * unit.toBaseFactor > 999_999_999_999.999) return false;
  const precision = String(unit.step).split(".")[1]?.length ?? 0;
  return (material.quantity.split(".")[1]?.length ?? 0) <= precision;
}

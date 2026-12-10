export const manualMaterialId = "00000000-0000-0000-0000-000000000000";

export type StockMaterial = {
  id: string;
  name: string;
  unit: string;
  unitPrice: number;
  quantity: string;
};

export function validStockQuantity(material: StockMaterial) {
  const amount = Number(material.quantity);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999.999) return false;
  return material.unit === "adet" || material.unit === "takım"
    ? Number.isInteger(amount)
    : /^\d+(\.\d{1,3})?$/.test(material.quantity);
}

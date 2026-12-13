import { useQuery } from "@tanstack/react-query";
import api from "@/core/api/axios";

export type StockUnitDefinition = {
  code: string; label: string; step: number; baseCode: string; toBaseFactor: number;
};

export function useStockUnits() {
  return useQuery({
    queryKey: ["stock", "units"],
    queryFn: async ({ signal }) => (await api.get<StockUnitDefinition[]>("/stock/units", { signal })).data,
    staleTime: Infinity,
  });
}

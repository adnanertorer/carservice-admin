import type { CustomerVehicleModel } from "@/features/customer-vehicles/models/customer-vehicle-model";

export type MainServiceModel = {
  id: string;
  description?: string;
  cost: number;
  hasInvoice?: boolean;
  vehicleId: string;
  serviceDate: Date | string;
  mainServiceStatus: number;
  kilometer?: number;

  vehicle?: CustomerVehicleModel
};

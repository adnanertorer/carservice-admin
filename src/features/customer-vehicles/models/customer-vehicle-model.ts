export type CustomerVehicleModel = {
    id: string;
    brand: string;
    model: string;
    year: number;
    plate: string;
    engine: string;
    veriApiTypeCode?: string | null;
    fuelTypeId: number;
    serialNumber: string;
}
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { SubServiceModel } from "../models/sub-service-model";
import { SubServiceActions } from "./sub-service-actions";

interface SubServiceCardProps {
  onSubServiceUpdated?: () => Promise<void>;
  onDeleteRequest?: (item: SubServiceModel) => void;
  subService: SubServiceModel;
  mainServiceStatus?: number;
}

export function SubServiceCard({
  onSubServiceUpdated,
  onDeleteRequest,
  subService,
  mainServiceStatus,
}: SubServiceCardProps) {
  return (
    <Card className="w-full mb-3">
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="font-semibold text-sm mb-2">
                {subService.mainService?.vehicle?.plate}{" "}
                {subService.mainService?.vehicle?.brand}{" "}
                {subService.mainService?.vehicle?.model}
                Servis Ayrıntıları
              </h3>
              <Label>İşlem</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.operation}
              </p>
              <Label>Personel</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.companyRepresentativeName || [subService.employee?.name, subService.employee?.surname].filter(Boolean).join(" ")}
              </p>
              <Label>İşlem Tarihi</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.operationDate instanceof Date
                  ? subService.operationDate.toLocaleDateString()
                  : subService.operationDate}
              </p>
              <Label>Açıklama</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.description}
              </p>
              <Label>Tedarikçi</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.supplier?.name}
              </p>
              <Label>Malzeme</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.material}
              </p>
              <Label>Malzeme Markası</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.materialBrand}
              </p>
              <Label>Malzeme Maliyeti</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.materialCost}
              </p>
              {subService.stockPurchaseCost != null && (
                <>
                  <Label>Alış maliyeti</Label>
                  <p className="text-xs text-muted-foreground mb-2">
                    {subService.stockPurchaseCost.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}
                  </p>
                </>
              )}
              <Label>İndirim</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.discount}
              </p>
              <Label>Maliyet</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {subService.cost}
              </p>
            </div>
          </div>

          <SubServiceActions subService={subService} mainServiceStatus={mainServiceStatus}
            onSubServiceUpdated={onSubServiceUpdated} onDeleteRequest={onDeleteRequest} />
        </div>
      </CardContent>
    </Card>
  );
}

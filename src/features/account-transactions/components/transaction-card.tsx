import { Card, CardContent } from "@/components/ui/card";
import type { AccountTransactionModel } from "../models/account-transaction-model";
import { formatCurrency, formatDate } from "@/core/components/tools/stringOps";
import { getTransactionType } from "@/core/enums/carServiceEnum";

interface TransactionCardProps {
  transaction: AccountTransactionModel;
}

export function TransactionCard({ transaction }: TransactionCardProps) {

  const transactionType = getTransactionType(transaction.transactionType);

  return (
    <Card className="w-full mb-3">
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Üst kısım - İsim ve Tarih */}
          <div className="flex justify-between items-start">
            <div>
              <h3 className="font-semibold text-sm">{transaction.ownerName}</h3>
              <p className="text-xs text-muted-foreground">
                {formatDate(transaction.transactionDate)}
              </p>
            </div>
            <div className="text-right">
              <span className={`text-xs font-medium ${transactionType.color}`}>
                {transactionType.label}
              </span>
            </div>
          </div>
          {transaction.referenceNumber && <p className="break-all text-xs text-muted-foreground">
            Referans İşlem No {transaction.referenceNumber}
          </p>}

          {/* Açıklama */}
          {transaction.description && (
            <p className="text-sm text-gray-700 bg-gray-50 p-2 rounded">
              {transaction.description}
            </p>
          )}

          {/* Alt kısım - Tutarlar */}
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="text-center">
              <p className="text-muted-foreground">Alacak</p>
              <p className="font-medium text-green-600">
                {formatCurrency(transaction.claim)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-muted-foreground">Borç</p>
              <p className="font-medium text-red-600">
                {formatCurrency(transaction.debt)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-muted-foreground">Bakiye</p>
              <p className={`font-medium ${
                transaction.balance >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {formatCurrency(transaction.balance)}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

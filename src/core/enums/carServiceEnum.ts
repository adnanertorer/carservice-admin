 export const getTransactionType = (type: number) => {
    switch (type) {
      case 1:
        return { label: "Gelir", color: "text-green-600" };
      case 2:
        return { label: "Gider", color: "text-red-600" };
      case 0:
        return { label: "İşlem Ücreti", color: "text-gray-600" };
      case 3:
        return { label: "Düzeltme", color: "text-gray-600" };
      case 4:
        return { label: "Mal Alımı", color: "text-red-600" };
      case 5:
        return { label: "Tedarikçi Ödemesi", color: "text-red-600" };
      case 6:
        return { label: "Mal Alım İadesi", color: "text-green-600" };
      case 7:
        return { label: "Tedarikçi İade Tahsilatı", color: "text-green-600" };
      default:
        return { label: "Diğer", color: "text-gray-600" };
    }
  };

  export const getFuelType = (type: number) => {
    switch (type) {
      case 1:
        return "Benzin";
      case 2:
        return "Dizel";
      case 3:
        return "LPG";
      default:
        return "Bilinmiyor";
    }
  };

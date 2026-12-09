import { Badge, formatDate } from "@/components/ui";
import { isExpired, daysUntilExpiry } from "@/lib/services/inventory";
import { EXPIRY_WARNING_DAYS } from "@/lib/constants";

// تاريخ الصلاحية بلون حسب حالته (FR-13): أحمر للمنتهية وللقريبة من الانتهاء
export default function ExpiryBadge({ batch }) {
  if (isExpired(batch)) {
    return <Badge className="bg-red-100 text-red-800">منتهية: {formatDate(batch.expiryDate)}</Badge>;
  }
  const days = daysUntilExpiry(batch);
  if (days <= EXPIRY_WARNING_DAYS) {
    return (
      <Badge className="bg-red-100 text-red-800">
        {formatDate(batch.expiryDate)} (بعد {days} يوم)
      </Badge>
    );
  }
  return formatDate(batch.expiryDate);
}

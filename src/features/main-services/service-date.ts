const formatter = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toServiceDateInput(value: Date | string) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = formatter.formatToParts(date);
  const read = (type: "year" | "month" | "day") => parts.find((part) => part.type === type)?.value;
  return [read("year"), read("month"), read("day")].join("-");
}

export function formatServiceDate(value: Date | string) {
  return toServiceDateInput(value).split("-").reverse().join(".");
}

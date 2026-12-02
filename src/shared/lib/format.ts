export function money(value: number | null | undefined, currency = "KES") {
  return value === null || value === undefined
    ? "--"
    : new Intl.NumberFormat("en", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(value);
}
export function quantity(value: number) {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 3 }).format(
    value,
  );
}
export function dateTime(value: string, zone: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  }).format(new Date(value));
}
export function today(zone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function monthStart(date: string) {
  return `${date.slice(0, 7)}-01`;
}
export const manages = (role: string) => role === "ADMIN" || role === "MANAGER";
export const reports = (role: string) => manages(role) || role === "AUDITOR";

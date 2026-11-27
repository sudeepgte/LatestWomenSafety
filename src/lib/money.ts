export function rupeesToPaise(input: string): number {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error("Enter an amount with up to two decimal places.");
  }
  const [rupees, fraction = ""] = trimmed.split(".");
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise < 0) {
    throw new Error("Amount is out of range.");
  }
  return paise;
}

export function formatPaise(amountMinor: number, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function commissionPaise(amountMinor: number, rateBps: number): number {
  if (!Number.isInteger(amountMinor) || amountMinor < 0) {
    throw new Error("Amount must be a non-negative integer in paise.");
  }
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) {
    throw new Error("Commission rate is invalid.");
  }
  return Math.floor((amountMinor * rateBps) / 10000);
}

export function providerNetPaise(amountMinor: number, rateBps: number): number {
  return amountMinor - commissionPaise(amountMinor, rateBps);
}

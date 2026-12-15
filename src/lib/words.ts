const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen",
  "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(" ");
  const [size, name] = n >= 1e7 ? [1e7, "Crore"] : n >= 1e5 ? [1e5, "Lakh"] : n >= 1000 ? [1000, "Thousand"] : [100, "Hundred"];
  return [words(Math.floor(n / Number(size))), name, words(n % Number(size))].filter(Boolean).join(" ");
}

/** 21830.5 -> "Twenty One Thousand Eight Hundred Thirty Rupees and Fifty Paise Only" */
export function amountInWords(amount: number): string {
  const paise = Math.round(amount * 100);
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return `${words(rupees) || "Zero"} Rupees${rest ? ` and ${words(rest)} Paise` : ""} Only`;
}

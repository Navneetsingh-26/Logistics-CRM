import type { RateCard } from "./types";

/** base + distance + weight, but never less than the minimum price. Rounded to 2 decimals. */
export function calculateRate(card: RateCard, distanceKm: number, weightKg: number) {
  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const distance_charge = round(card.per_km * distanceKm);
  const weight_charge = round(card.per_kg * weightKg);
  const sum = round(card.base_fare + distance_charge + weight_charge);
  return {
    base_fare: card.base_fare, distance_charge, weight_charge,
    minimum_used: sum < card.minimum_price,
    price: Math.max(sum, card.minimum_price),
  };
}

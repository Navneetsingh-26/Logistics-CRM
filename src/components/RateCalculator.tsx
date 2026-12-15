"use client";

import Link from "next/link";
import { useState } from "react";
import { callApi } from "@/lib/client";
import { label, VEHICLE_TYPES } from "@/lib/constants";
import { formatMoney } from "@/lib/format";

type Result = { base_fare: number; distance_charge: number; weight_charge: number; minimum_used: boolean; price: number };

export function RateCalculator() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState<{ result: Result; quoteLink: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = (name: string) => (data.get(name) ? Number(data.get(name)) : null);
    const input = { vehicle_type: String(data.get("vehicle_type")), distance_km: number("distance_km"), weight_kg: number("weight_kg") };
    setErrors({});
    setMessage("");
    setAnswer(null);
    const res = await callApi<Result>("POST", "/api/rates/calculate", input);
    if (!res.ok) { setErrors(res.fields); setMessage(res.message); return; }
    const params = new URLSearchParams({ vehicle_type: input.vehicle_type, distance_km: String(input.distance_km), weight_kg: String(input.weight_kg), price: String(res.data.price) });
    setAnswer({ result: res.data, quoteLink: `/quotes/new?${params}` });
  }

  const box = (name: string, text: string) => (
    <label className="text-sm font-medium">{text}
      <input name={name} type="number" step="any" className="input mt-1" aria-invalid={Boolean(errors[name])} />
      {errors[name] && <span className="mt-1 block font-normal text-red-700">{errors[name]}</span>}
    </label>
  );

  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      <form onSubmit={submit} noValidate className="card grid gap-4">
        <label className="text-sm font-medium">Vehicle type
          <select name="vehicle_type" className="input mt-1">{VEHICLE_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
        </label>
        {box("distance_km", "Distance (km)")}
        {box("weight_kg", "Weight (kg)")}
        <button className="btn btn-primary justify-self-start">Calculate</button>
      </form>
      <section className="card" aria-label="Result" aria-live="polite">
        {answer ? (
          <>
            <p className="text-sm text-ink-600">Price before GST</p>
            <p className="text-3xl font-semibold" data-testid="rate-price">{formatMoney(answer.result.price)}</p>
            <p className="mt-3 text-sm text-ink-600">
              Base {formatMoney(answer.result.base_fare)} + distance {formatMoney(answer.result.distance_charge)} + weight {formatMoney(answer.result.weight_charge)}
              {answer.result.minimum_used && ". This is below the minimum, so the minimum price is used."}
            </p>
            <Link href={answer.quoteLink} className="btn mt-5">Use in a new quote</Link>
          </>
        ) : <p className="text-sm text-ink-600">{message || "Enter the distance and weight to see a price."}</p>}
      </section>
    </div>
  );
}

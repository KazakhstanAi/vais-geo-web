import type { ApiAdapter } from "./adapter";
import { createHttpAdapter } from "./httpAdapter";
import { createMockAdapter } from "./mock/mockAdapter";

export const DATA_MODE: "demo" | "live" = import.meta.env.VITE_DATA_MODE === "live" ? "live" : "demo";

let adapter: ApiAdapter | null = null;

export function getApi(): ApiAdapter {
  adapter ??= DATA_MODE === "live" ? createHttpAdapter() : createMockAdapter();
  return adapter;
}

/** Tests inject their own adapter. */
export function setApi(a: ApiAdapter): void {
  adapter = a;
}

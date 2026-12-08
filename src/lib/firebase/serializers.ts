import { Timestamp } from "firebase-admin/firestore";

export function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === "string") return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === "object" && val !== null && "toDate" in val) {
    const maybeFn = (val as { toDate?: () => Date }).toDate;
    if (typeof maybeFn === "function") {
      return maybeFn.call(val).toISOString();
    }
  }
  return new Date().toISOString();
}

export function serializeDoc<T extends object>(
  id: string,
  data: Record<string, unknown>
): T & { id: string } {
  const out: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(data)) {
    if (v instanceof Timestamp || (typeof v === "object" && v !== null && "toDate" in v)) {
      out[k] = toIsoString(v);
    } else if (Array.isArray(v)) {
      out[k] = v.map((item) => {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const nested: Record<string, unknown> = {};
          for (const [nk, nv] of Object.entries(item as Record<string, unknown>)) {
            nested[nk] =
              nv instanceof Timestamp || (typeof nv === "object" && nv !== null && "toDate" in nv)
                ? toIsoString(nv)
                : nv;
          }
          return nested;
        }
        return item;
      });
    } else {
      out[k] = v;
    }
  }
  return out as T & { id: string };
}

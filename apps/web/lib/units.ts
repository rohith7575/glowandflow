export const UNITS = ["number", "piece", "set", "feet", "meter", "sqft"] as const;

export type Unit = (typeof UNITS)[number];

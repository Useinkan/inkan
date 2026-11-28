/** One line of the live ticker. */
export type TickerEvent = {
  kind: "sealed" | "pressed" | "paid";
  at: number; // ms
  name: string;
  serial: string;
  href: string;
  detail: string;
};

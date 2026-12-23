export {};

declare global {
  interface Window {
    mountField: (o: { host: HTMLElement | null }) => unknown;
    tmFigures: (delays: number[]) => void;
    tmFigDelays?: number[];
  }
}

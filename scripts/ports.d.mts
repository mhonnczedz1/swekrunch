export const PORT_BLOCKS: Record<string, number>;
export function portsFor(
  dir: string,
  env?: Record<string, string | undefined>,
): { app: number; gallery: number };

export function writeDevEnv(
  dir: string,
  env?: Record<string, string | undefined>,
): { created: boolean; message: string };

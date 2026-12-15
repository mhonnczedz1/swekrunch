import { RECOVERY_ALPHABET, formatRecoveryCode } from '@/accounts/rules';

const BYTES = 16;

/**
 * A fresh recovery code, formatted `XXXX-XXXX-XXXX-XXXX`. Each byte's low 5 bits pick one alphabet
 * character. 32 divides 256, so there is no modulo bias: 16 characters are 80 random bits.
 */
export function newRecoveryCode(random: (n: number) => Uint8Array): string {
  const bytes = random(BYTES);
  if (bytes.length !== BYTES) throw new Error('The random source returned the wrong number of bytes.');
  let code = '';
  for (let i = 0; i < BYTES; i++) code += RECOVERY_ALPHABET[bytes[i]! & 31];
  return formatRecoveryCode(code);
}

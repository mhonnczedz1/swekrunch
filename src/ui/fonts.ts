import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';

// Only app/layout.tsx imports this file. It must stay out of the @/ui barrel.
const display = Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz'], display: 'swap', variable: '--nf-display' });
const body = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '600'], display: 'swap', variable: '--nf-body' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '600'], display: 'swap', variable: '--nf-mono' });

export const fontClassNames: string = [display.variable, body.variable, mono.variable].join(' ');

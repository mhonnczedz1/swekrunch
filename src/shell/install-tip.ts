export const DISMISS_KEY = 'swk-install-tip-dismissed';

export type InstallEnv = { isIosSafari: boolean; isStandalone: boolean; dismissed: boolean };

/** The tip is only for iOS Safari, where the install steps are hidden in the share sheet. */
export function shouldShowInstallTip(env: InstallEnv): boolean {
  return env.isIosSafari && !env.isStandalone && !env.dismissed;
}

export function detectEnv(nav: { userAgent: string; standalone?: boolean }): InstallEnv {
  const ua = nav.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua);
  // Other iOS browsers (Chrome, Firefox, Edge) put their own token in the user agent.
  const isIosSafari = ios && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    // Storage blocked: show the tip until it is closed for this visit.
  }
  return { isIosSafari, isStandalone: nav.standalone === true, dismissed };
}

export function dismissInstallTip(): void {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Storage blocked: the tip returns next visit.
  }
}

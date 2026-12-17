/** Used instead of `local-config.ts` in production builds (Vercel, Docker). No demo login, no local mailbox. */
export const LOCAL = {
  demoMode: false,
  demoAdmin: { email: '', password: '' },
  mailboxUrl: null as string | null,
};

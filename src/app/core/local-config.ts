/**
 * Settings for running on your own computer (`ng serve`). The production build swaps this file for
 * `local-config.prod.ts` (see "fileReplacements" in angular.json), so none of this ships to the live site.
 */
export const LOCAL = {
  /** Shows the "Try the demo" guide with the seeded admin login on the sign-in page. */
  demoMode: true,
  demoAdmin: { email: 'admin@resort.local', password: 'Admin@12345' },
  /** Where local test emails (such as sign-in codes) can be read. */
  mailboxUrl: 'http://localhost:8025' as string | null,
};

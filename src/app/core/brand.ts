import { LOCAL } from './local-config';

export const BRAND = 'Rysen Stays';

/**
 * Payments run against a simulated card gateway. While this is true the payment page shows the test
 * cards. Set it to false when a real payment provider is connected.
 */
export const PAYMENT_SANDBOX = true;

/**
 * Where local test emails (such as sign-in codes) can be read while developing. Local only: the
 * production build uses local-config.prod.ts, where this is null.
 */
export const DEV_MAILBOX_URL: string | null = LOCAL.mailboxUrl;

/**
 * Demo mode shows a "Try the demo" guide on the sign-in page with the seeded administrator login, so
 * anyone running the project locally can explore both sides. It is on for `ng serve` and off in production
 * builds (see local-config.ts and local-config.prod.ts).
 */
export const DEMO_MODE = LOCAL.demoMode;
export const DEMO_ADMIN = LOCAL.demoAdmin;

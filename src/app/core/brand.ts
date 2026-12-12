export const BRAND = 'Rysen Stays';

/**
 * Payments run against a simulated card gateway. While this is true the payment page shows the test
 * cards. Set it to false when a real payment provider is connected.
 */
export const PAYMENT_SANDBOX = true;

/**
 * Where local test emails (such as sign-in codes) can be read while developing. Set to null in
 * production, when a real mail provider delivers them.
 */
export const DEV_MAILBOX_URL: string | null = 'http://localhost:8025';

/**
 * Demo mode shows a "Try the demo" guide on the sign-in page with the seeded administrator login, so
 * anyone running the project locally can explore both sides. Set it to false for a real launch, and
 * change or remove the seeded administrator (SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD) at the same time.
 */
export const DEMO_MODE = true;
export const DEMO_ADMIN = { email: 'admin@resort.local', password: 'Admin@12345' };

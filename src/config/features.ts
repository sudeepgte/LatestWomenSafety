/** Product flags for areas outside the eight-module scope. */
export const featureFlags = {
  creatorHub: false,
  commerce: false,
  jobs: false,
  financialLiteracy: false,
  sos: false,
} as const;

/**
 * Live investment settlement stays disabled in code until legal, regulatory,
 * payment-provider, and business-model reviews are explicitly approved.
 */
export const LIVE_INVESTMENT_ENABLED = false;

/**
 * Editable-at-runtime settings. Kept in a dependency-free module so the seed
 * script and the app can share one list.
 */
export const SETTING_DEFAULTS = {
  org_name: "CSPOA",
  org_legal_name: "Constitutional Sheriffs and Peace Officers Association",
  disclaimer:
    "This is a contribution, not a tax-deductible donation. No goods or services are provided in exchange for this contribution.",
  page_intro:
    "Your contribution supports the work of the Constitutional Sheriffs and Peace Officers Association. Please review the details below before submitting.",
  default_description: "General contribution",
  allow_other_type: "1",
  receipt_recipients: "",
  monthly_recipients: "",
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

// While the project is open in the Replit editor, links must point at the preview address.
const preview = process.env.NODE_ENV !== 'production' && process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : undefined;

/** Company facts shown on the site. Empty values are not displayed anywhere. */
export const site = {
  legalName: 'International CPD Ltd',
  companyNumber: '16132112',
  registeredOffice: process.env.SITE_REGISTERED_OFFICE ?? '',
  email: process.env.SITE_EMAIL ?? '',
  phone: process.env.SITE_PHONE ?? '',
  url: (preview ?? process.env.SITE_URL ?? 'https://international-cpd.com').replace(/\/$/, ''),
  // Client accounts stay closed until the company decides to open them.
  accountsOpen: process.env.ACCOUNTS_OPEN === '1',
};

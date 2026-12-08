/**
 * FleJexa Global Mart — Central Brand Identity
 *
 * Shared public identity settings for the website.
 * Update these values when the brand changes.
 *
 * Powered by TJC-OS remains a separate identity.
 */

export const BRAND = {
  name: "FleJexa Global Mart",
  shortName: "FleJexa",
  tagline: "Shop More. Save More. Get Rewarded.",

  poweredBy: "TJC-OS",

  contact: {
    phone: "+27 68 496 3972",
    whatsappDigits: "27684963972",
    whatsappUrl: "https://wa.me/27684963972",
  },

  logoPath: "/nexa-global-mart-logo.png",
  /** Real pixel size of logoPath (it is not square). */
  logoSizes: "640x563",
  /** Square app icons generated from the logo for installs and home screens. */
  appIcons: {
    icon192: "/icon-192.png",
    icon512: "/icon-512.png",
    maskable512: "/icon-maskable-512.png",
    appleTouch: "/apple-touch-icon.png",
  },
  faviconPath: "/favicon.ico?v=2",

  description:
    "Shop More. Save More. Get Rewarded. Discover products and global shopping opportunities with FleJexa Global Mart.",
} as const;

/**
 * Builds consistent page titles using the central brand name.
 *
 * Example:
 * brandPageTitle("Shop") => "Shop — FleJexa Global Mart"
 */
export function brandPageTitle(pageTitle?: string): string {
  return pageTitle
    ? `${pageTitle} — ${BRAND.name}`
    : BRAND.name;
}

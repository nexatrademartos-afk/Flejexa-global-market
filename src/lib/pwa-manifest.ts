import { BRAND } from "./brand";

/**
 * Brand fields used by the web app manifest. Kept separate so the manifest can
 * be built from any brand object, and tested without changing the real brand.
 */
export type ManifestBrand = {
  name: string;
  shortName: string;
  description: string;
  logoPath: string;
  /** Actual pixel size of the logo file, e.g. "640x563". */
  logoSizes?: string;
  /** Optional square icons. When present they are listed for installs. */
  appIcons?: {
    icon192?: string;
    icon512?: string;
    maskable512?: string;
  };
};

/**
 * Builds the PWA manifest from the central brand configuration. Served in
 * development and emitted into the client build by vite.config.ts.
 */
export function buildWebManifest(brand: ManifestBrand = BRAND) {
  return {
    name: brand.name,
    short_name: brand.shortName,
    description: brand.description,
    start_url: "/",
    display: "standalone",
    background_color: "#080808",
    theme_color: "#080808",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "48x48 32x32 16x16",
        type: "image/x-icon",
      },
      {
        src: brand.logoPath,
        sizes: brand.logoSizes ?? "512x512",
        type: "image/png",
        purpose: "any",
      },
      ...(brand.appIcons?.icon192
        ? [{ src: brand.appIcons.icon192, sizes: "192x192", type: "image/png", purpose: "any" }]
        : []),
      ...(brand.appIcons?.icon512
        ? [{ src: brand.appIcons.icon512, sizes: "512x512", type: "image/png", purpose: "any" }]
        : []),
      ...(brand.appIcons?.maskable512
        ? [
            {
              src: brand.appIcons.maskable512,
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ]
        : []),
    ],
  };
}

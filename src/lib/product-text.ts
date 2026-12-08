/**
 * Product names and descriptions are often pasted from WhatsApp, where
 * `*text*` means bold. On the website (and in Google results) those asterisks
 * show up literally, e.g. "*Kitchen Essentials Combo – R400 Only* ☕🍳".
 *
 * These helpers remove only the formatting asterisks for display and SEO.
 * They never change the stored catalogue data, prices or any other wording.
 */
export function cleanProductText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/\*/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/** Single-line version for titles, meta descriptions and structured data. */
export function cleanProductLine(value: string | null | undefined): string {
  return cleanProductText(value).replace(/\s+/g, " ").trim();
}

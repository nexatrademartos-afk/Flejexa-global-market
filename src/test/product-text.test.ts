import { describe, expect, it } from "vitest";
import { cleanProductLine, cleanProductText } from "@/lib/product-text";
import { buildWebManifest } from "@/lib/pwa-manifest";

describe("product text cleaning", () => {
  it("removes WhatsApp bold asterisks from names without changing wording", () => {
    expect(cleanProductLine("*Kitchen Essentials Combo – R400 Only* ☕🍳")).toBe(
      "Kitchen Essentials Combo – R400 Only ☕🍳",
    );
    expect(cleanProductLine("Exclusive Tech Combo Deal* 🚀")).toBe(
      "Exclusive Tech Combo Deal 🚀",
    );
    expect(cleanProductLine("Headphones")).toBe("Headphones");
  });

  it("keeps line breaks in descriptions but drops formatting asterisks", () => {
    expect(cleanProductText("*Price:* R599 ONLY\n• *Smart Watch*")).toBe(
      "Price: R599 ONLY\n• Smart Watch",
    );
    expect(cleanProductText(null)).toBe("");
  });
});

describe("PWA manifest icons", () => {
  it("declares real logo dimensions and square install icons", () => {
    const icons = buildWebManifest().icons;
    const logo = icons[1];
    expect(logo?.sizes).toBe("640x563");
    expect(logo?.purpose).toBe("any");
    expect(icons.some((i) => i.sizes === "192x192")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
  });
});

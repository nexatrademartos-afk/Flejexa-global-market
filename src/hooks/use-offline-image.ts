import { useEffect, useState } from "react";
import { readOfflineImage, saveOfflineImage } from "@/lib/offline-storage";

/**
 * Shows the real public image URL straight away (including in the
 * server-rendered HTML, so search engines and link previews can see product
 * photos), and saves a local copy in the background for offline use. The
 * saved copy is only shown when the device is offline.
 */
export function useOfflineImage(url: string | null | undefined): string | null {
  const [displayUrl, setDisplayUrl] = useState<string | null>(url ?? null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    setDisplayUrl(url ?? null);

    if (!url) {
      return () => {
        active = false;
      };
    }

    const imageUrl = url;

    function showBlob(blob: Blob) {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setDisplayUrl(objectUrl);
    }

    async function saveCopyInBackground() {
      try {
        const existing = await readOfflineImage(imageUrl);
        if (existing && existing.size > 0) return;
      } catch {
        // Ignore storage read problems and try to save a fresh copy.
      }

      try {
        const response = await fetch(imageUrl, { mode: "cors", credentials: "omit" });
        if (!response.ok) return;
        const blob = await response.blob();
        if (blob.size > 0 && blob.type.startsWith("image/")) {
          await saveOfflineImage(imageUrl, blob);
        }
      } catch (error) {
        // CORS or network failure: the normal online image still shows.
        console.warn("Unable to save an offline image:", error);
      }
    }

    async function showSavedCopy() {
      try {
        const savedBlob = await readOfflineImage(imageUrl);
        if (savedBlob) showBlob(savedBlob);
      } catch (error) {
        console.warn("Unable to read a saved product image:", error);
      }
    }

    const online = typeof navigator === "undefined" || navigator.onLine;
    if (online) {
      void saveCopyInBackground();
    } else {
      void showSavedCopy();
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return displayUrl;
}

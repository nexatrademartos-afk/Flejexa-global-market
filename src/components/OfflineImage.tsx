import { useEffect, useState, type ImgHTMLAttributes, type SyntheticEvent } from "react";
import { useOfflineImage } from "@/hooks/use-offline-image";
import { readOfflineImage } from "@/lib/offline-storage";

type OfflineImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src: string | null | undefined;
};

export function OfflineImage({ src, onError, ...props }: OfflineImageProps) {
  const displaySrc = useOfflineImage(src);
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null);

  // Reset any saved-copy fallback when the image changes.
  useEffect(() => {
    setFallbackSrc(null);
  }, [src]);

  useEffect(() => {
    return () => {
      if (fallbackSrc) URL.revokeObjectURL(fallbackSrc);
    };
  }, [fallbackSrc]);

  async function handleError(event: SyntheticEvent<HTMLImageElement, Event>) {
    onError?.(event);
    // If the online image fails (for example a weak connection), show the
    // locally saved copy when one exists.
    if (!src || fallbackSrc) return;
    try {
      const saved = await readOfflineImage(src);
      if (saved) setFallbackSrc(URL.createObjectURL(saved));
    } catch {
      // No saved copy available.
    }
  }

  const finalSrc = fallbackSrc ?? displaySrc;
  if (!finalSrc) return null;

  return <img {...props} src={finalSrc} onError={handleError} />;
}

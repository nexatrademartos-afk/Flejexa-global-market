
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Facebook,
  Share2,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

type ProductShareMenuProps = {
  productUrl: string;
};

export function ProductShareMenu({
  productUrl,
}: ProductShareMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<
    "idle" | "success" | "error"
  >("idle");

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setCopyStatus("idle");
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setCopyStatus("idle");
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  async function copyProductLink() {
    let copied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(productUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    // Fallback for browsers where Clipboard API is unavailable.
    if (!copied) {
      const textArea = document.createElement("textarea");

      textArea.value = productUrl;
      textArea.setAttribute("readonly", "");
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      textArea.style.pointerEvents = "none";

      document.body.appendChild(textArea);
      textArea.select();

      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }

      document.body.removeChild(textArea);
    }

    setCopyStatus(copied ? "success" : "error");
  }

  useEffect(() => {
  if (copyStatus !== "success") return;

  const timeout = window.setTimeout(() => {
    setIsOpen(false);
    setCopyStatus("idle");
  }, 2000);

  return () => window.clearTimeout(timeout);
}, [copyStatus]);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    productUrl,
  )}`;

  const facebookUrl =
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
      productUrl,
    )}`;

  return (
    <div ref={menuRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => {
          setIsOpen((previous) => !previous);
          setCopyStatus("idle");
        }}
        aria-label={isOpen ? "Close share menu" : "Share product"}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="grid h-10 w-10 place-items-center rounded-full border border-border bg-background/90 transition-colors hover:bg-background"
      >
        {isOpen ? (
          <X className="h-5 w-5 text-foreground" />
        ) : (
          <Share2 className="h-5 w-5 text-foreground" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Share product"
          className="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-xl border border-[#3B4655] bg-[#202936] p-1.5 text-white shadow-xl"
        >
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#303B4A]"
          >
            <WhatsAppIcon className="h-5 w-5 text-[#25D366]" />
            <span>WhatsApp</span>
          </a>

          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-white transition-colors hover:bg-[#303B4A]"
          >
            <Facebook className="h-5 w-5 text-[#1877F2]" />
            <span>Facebook</span>
          </a>

                    <button
            type="button"
            role="menuitem"
            onClick={copyProductLink}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
              copyStatus === "success"
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-white hover:bg-[#303B4A]"
            }`}
          >
            <span>
              {copyStatus === "success" ? "Copied!" : "Copy Link"}
            </span>
          </button>

                {copyStatus === "success" && (
            <p
              role="status"
              className="px-3 pb-2 text-xs text-emerald-300"
            >
              Product link copied to your clipboard.
            </p>
          )}

          {copyStatus === "error" && (
            <p
              role="status"
              className="px-3 pb-2 text-xs text-destructive"
            >
              Could not copy link. Please try again.
            </p>
          )}
        </div>
      )}
    </div>
  );
    }

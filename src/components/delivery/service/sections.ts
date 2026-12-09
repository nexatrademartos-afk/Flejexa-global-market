import {
  Bell,
  Coins,
  HelpCircle,
  LayoutDashboard,
  Package,
  ScanLine,
  Truck,
  UserRound,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type DeliverySectionId =
  | "overview"
  | "available"
  | "mine"
  | "warehouse"
  | "collection"
  | "earnings"
  | "profile"
  | "notifications"
  | "help";

export const DELIVERY_SECTIONS: {
  id: DeliverySectionId;
  label: string;
  short: string;
  icon: LucideIcon;
}[] = [
  { id: "overview", label: "Delivery Overview", short: "Overview", icon: LayoutDashboard },
  { id: "available", label: "Available Deliveries", short: "Available", icon: Package },
  { id: "mine", label: "My Deliveries", short: "My jobs", icon: Truck },
  { id: "warehouse", label: "Warehouse Operations", short: "Warehouse", icon: Warehouse },
  { id: "collection", label: "Collection Verification", short: "Collect", icon: ScanLine },
  { id: "earnings", label: "Earnings & Wallet", short: "Earnings", icon: Coins },
  { id: "profile", label: "My Profile & Documents", short: "Profile", icon: UserRound },
  { id: "notifications", label: "Notifications", short: "Alerts", icon: Bell },
  { id: "help", label: "Help & Support", short: "Help", icon: HelpCircle },
];

/** Primary sections shown in the mobile bottom bar; the rest live under "More". */
export const MOBILE_PRIMARY: DeliverySectionId[] = [
  "overview",
  "available",
  "mine",
  "notifications",
];

export const isDeliverySection = (v: unknown): v is DeliverySectionId =>
  typeof v === "string" && DELIVERY_SECTIONS.some((s) => s.id === v);

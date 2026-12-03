import { BRAND } from "@/lib/brand";
import { CustomerNotificationBell } from "./CustomerNotificationBell";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Heart,
  Home,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
  LogIn,
  UserPlus,
  Flame,
  Handshake,
  Gift,
  Wallet,
  Briefcase,
  LayoutDashboard,
  Package,
  Truck,
  MapPin,
  Bell,
  Settings,
  CircleHelp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { useLocalList } from "@/lib/local-list";
import { cleanupCurrentDevicePushSubscription } from "@/lib/push-subscription";

function useCustomerSession() {
  const [signedIn, setSignedIn] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      setSignedIn(!error && Boolean(data.session));
      setSessionReady(true);
    }

    void checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      setSignedIn(Boolean(session));
      setSessionReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return { signedIn, sessionReady };
}

function useCustomerSignOut() {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;

    setSigningOut(true);

    try {
      await cleanupCurrentDevicePushSubscription();

const { error } = await supabase.auth.signOut();

      if (error) {
        setSigningOut(false);
        return;
      }

      await navigate({ to: "/", replace: true });
    } catch {
      setSigningOut(false);
    }
  }

  return { signOut, signingOut };
}

export function Logo() {
  return (
    <Link
      to="/"
      aria-label={`${BRAND.name} home`}
      className="flex min-w-0 flex-none items-center gap-2.5 transition-opacity hover:opacity-90 sm:gap-3"
    >
      <span className="grid h-[72px] w-[72px] shrink-0 place-items-center overflow-hidden rounded-xl border border-gold/50 bg-ink shadow-[0_0_20px_rgba(212,175,55,0.16)] sm:h-[88px] sm:w-[88px]">
        <img
          src={BRAND.logoPath}
          alt=""
          className="h-full w-full object-contain p-0.5"
          fetchPriority="high"
        />
      </span>

      <span className="flex min-w-0 flex-col justify-center leading-tight">
        <span className="font-display text-base font-extrabold tracking-wide text-gold sm:text-xl">
          FleJexa
        </span>

        <span className="font-display text-sm font-bold tracking-wide text-slate-200 sm:text-lg">
          Global Mart
        </span>

        <span className="mt-1 max-w-[170px] text-[9px] font-medium leading-tight text-slate-300 sm:max-w-none sm:text-[10px]">
          {BRAND.tagline}
        </span>

        <span className="mt-1 text-[9px] font-semibold tracking-wide text-slate-400 sm:text-[10px]">
          Powered by <span className="text-gold">{BRAND.poweredBy}</span>
        </span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const isWorkerArea =
    pathname === "/workforce" ||
    pathname.startsWith("/workforce/");

  return isWorkerArea ? (
    <WorkerSiteHeader />
  ) : (
    <CustomerSiteHeader />
  );
}

function WorkerSiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const { signOut, signingOut } = useCustomerSignOut();

  function closePanels() {
    setMenuOpen(false);
    setSearchOpen(false);
    setNotificationsOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-background/95 shadow-[0_2px_18px_rgba(212,175,55,0.08)] backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
        <Logo />

        <div className="flex shrink-0 items-center gap-2">
          {/* 1. Job search */}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((current) => !current);
              setNotificationsOpen(false);
              setMenuOpen(false);
            }}
            aria-label={searchOpen ? "Close job search" : "Search jobs"}
            aria-expanded={searchOpen}
            aria-controls="worker-job-search"
            title="Search job opportunities"
            className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {searchOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Search className="h-5 w-5" />
            )}
          </button>

          {/* 2. Worker notifications */}
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((current) => !current);
              setSearchOpen(false);
              setMenuOpen(false);
            }}
            aria-label="Worker notifications"
            aria-expanded={notificationsOpen}
            aria-controls="worker-notifications-panel"
            title="Worker notifications"
            className={`grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
              notificationsOpen ? "text-gold" : ""
            }`}
          >
            <Bell className="h-5 w-5" />
          </button>

          {/* 3. Job seeker navigation */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen((current) => !current);
              setSearchOpen(false);
              setNotificationsOpen(false);
            }}
            aria-label={menuOpen ? "Close worker navigation" : "Open worker navigation"}
            aria-expanded={menuOpen}
            aria-controls="worker-navigation-menu"
            title="Job seeker navigation"
            className="grid h-10 w-10 place-items-center rounded-full border border-gold/30 transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {menuOpen ? (
              <X className="h-5 w-5 text-gold" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Job search panel */}
      {searchOpen && (
        <form
          id="worker-job-search"
          action="/jobs"
          method="get"
          role="search"
          className="border-t border-gold/20 bg-background/98 px-3 py-3 sm:px-6"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2">
            <input
              type="search"
              name="q"
              autoFocus
              placeholder="Search jobs, locations and opportunities..."
              aria-label="Search job opportunities"
              className="field min-w-0 flex-1"
            />
            <button type="submit" className="btn btn-gold">
              Search
            </button>
          </div>
        </form>
      )}

      {/* Worker notifications panel */}
      {notificationsOpen && (
        <section
          id="worker-notifications-panel"
          aria-label="Worker notifications"
          className="border-t border-gold/20 bg-background/98 px-4 py-5 shadow-xl"
        >
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-gold/40 bg-gold/10 text-gold">
                <Bell className="h-5 w-5" />
              </span>

              <div>
                <h2 className="text-sm font-bold">
                  Worker notifications
                </h2>
                <p className="text-xs text-muted-foreground">
                  Important workforce updates
                </p>
              </div>
            </div>

            <div
              role="status"
              className="mt-4 rounded-xl border border-border p-4"
            >
              <p className="text-sm font-semibold">
                Your worker inbox is getting ready
              </p>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Application progress, verification decisions and
                important workforce updates will appear here when
                the worker application and notification services
                are connected.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Job seeker navigation menu */}
      {menuOpen && (
        <div
          id="worker-navigation-menu"
          className="max-h-[80vh] overflow-y-auto border-t border-gold/20 bg-background/98 px-4 py-4 shadow-xl backdrop-blur-xl"
        >
          <nav
            aria-label="Job seeker navigation"
            className="mx-auto grid max-w-6xl gap-1"
          >
            <p className="px-3 pb-2 text-xs font-bold uppercase tracking-widest text-gold">
              JOB SEEKER MENU
            </p>

            <Link
              to="/workforce"
              onClick={closePanels}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <LayoutDashboard className="h-4 w-4 text-gold" />
              My Worker Dashboard
            </Link>

            <Link
              to="/jobs"
              onClick={closePanels}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <Briefcase className="h-4 w-4 text-gold" />
              Find Job Opportunities
            </Link>

            <Link
              to="/"
              onClick={closePanels}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <Home className="h-4 w-4 text-gold" />
              FleJexa Home
            </Link>

            <div className="my-2 border-t border-gold/20" />

            <button
              type="button"
              onClick={() => {
                closePanels();
                void signOut();
              }}
              disabled={signingOut}
              className="btn btn-gold mt-2 flex w-full items-center justify-center py-3 font-bold disabled:opacity-60"
            >
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}

function CustomerSiteHeader() {
 const cart = useLocalList("nexa-cart");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const cartCount = Object.values(cart.quantities).reduce(
    (total, quantity) => total + quantity,
    0,
  );
  const { signedIn, sessionReady } = useCustomerSession();
  const { signOut, signingOut } = useCustomerSignOut();

  useEffect(() => {
    setMenuOpen(false);
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-background/95 backdrop-blur-md shadow-[0_2px_18px_rgba(212,175,55,0.08)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-6">
          <Logo />

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-5 text-sm lg:flex"
          >
            <Link
              to="/shop"
              activeProps={{ className: "font-semibold text-gold" }}
              className="text-muted-foreground transition-colors hover:text-gold"
            >
              Shop
            </Link>
                        <Link
              to="/jobs"
              activeProps={{ className: "font-semibold text-gold" }}
              className="text-muted-foreground transition-colors hover:text-gold"
            >
              Find Jobs
            </Link>
            <Link
              to="/sell"
              activeProps={{ className: "font-semibold text-gold" }}
              className="text-muted-foreground transition-colors hover:text-gold"
            >
              Sell on {BRAND.shortName}
            </Link>
            <Link
              to="/account"
              activeProps={{ className: "font-semibold text-gold" }}
              className="text-muted-foreground transition-colors hover:text-gold"
            >
              Account
            </Link>
            <Link
              to="/about"
              activeProps={{ className: "font-semibold text-gold" }}
              className="text-muted-foreground transition-colors hover:text-gold"
            >
              About Us
            </Link>
            <Link
              to="/policies"
              activeProps={{ className: "font-semibold text-gold" }}
              className="text-muted-foreground transition-colors hover:text-gold"
            >
              Policy Centre
            </Link>
          </nav>
        </div>

        <div className="relative flex shrink-0 items-center gap-2">
  <CustomerNotificationBell />
          <Link
            to="/wishlist"
            aria-label="Wishlist"
            title="Wishlist"
            className="hidden h-10 w-10 place-items-center rounded-full transition hover:bg-secondary sm:grid"
          >
            <Heart className="h-5 w-5" />
          </Link>

          <div className="hidden sm:block">
            <WorkspaceSwitcher />
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            {sessionReady && signedIn ? (
              <>
                <Link to="/account" className="btn btn-outline">
                  <User className="h-4 w-4" />
                  My dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  disabled={signingOut}
                  className="btn btn-gold disabled:opacity-60"
                >
                  {signingOut ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link to="/sign-in" className="btn btn-outline">
                  Sign in
                </Link>
                <Link to="/sign-up" className="btn btn-gold">
                  Create account
                </Link>
              </>
            )}
          </div>

                    <button
            type="button"
            onClick={() => setSearchOpen((current) => !current)}
            aria-label={searchOpen ? "Close search" : "Open search"}
            aria-expanded={searchOpen}
            className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary"
          >
            {searchOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Search className="h-5 w-5" />
            )}
          </button>

          <Link
            to="/cart"
            aria-label={`Cart${cartCount > 0 ? `, ${cartCount} items` : ""}`}
            title="Shopping cart"
            className="relative grid h-10 w-10 place-items-center rounded-full transition hover:bg-secondary"
          >
            <ShoppingCart className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
                  <button
            type="button"
            onClick={() => setMenuOpen((current) => !current)}
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            aria-controls="nexa-mobile-menu"
            className="grid h-10 w-10 place-items-center rounded-full border border-gold/30 transition hover:bg-secondary lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5 text-gold" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
      </div>

            {searchOpen && (
        <form
          action="/shop"
          method="get"
          role="search"
          className="border-t border-gold/20 bg-background/98 px-3 py-3 sm:px-6"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2">
            <input
              type="search"
              name="q"
              autoFocus
              placeholder="Search products, brands and categories..."
              aria-label="Search products"
              className="field min-w-0 flex-1"
            />
            <button type="submit" className="btn btn-gold">
              Search
            </button>
          </div>
        </form>
      )}

      {menuOpen && (
        <div
          id="nexa-mobile-menu"
          className="max-h-[80vh] overflow-y-auto border-t border-gold/20 bg-background/98 px-4 py-4 shadow-xl backdrop-blur-xl lg:hidden"
        >
          <nav
            aria-label="Mobile menu"
            className="mx-auto grid max-w-6xl gap-1"
          >
            <Link
              to="/"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <Home className="h-4 w-4 text-gold" />
              Home
            </Link>
            <Link
              to="/shop"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <ShoppingBag className="h-4 w-4 text-gold" />
              Shop products
            </Link>
                        <Link
              to="/jobs"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <Briefcase className="h-4 w-4 text-gold" />
              Find Jobs
            </Link>
            <Link
              to="/sell"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              Sell on {BRAND.shortName}
            </Link>
            <Link
              to="/wishlist"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <Heart className="h-4 w-4 text-gold" />
              Wishlist
            </Link>
            <Link
              to="/cart"
              onClick={closeMenu}
              className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <span className="flex items-center gap-3">
                <ShoppingBag className="h-4 w-4 text-gold" />
                Shopping cart
              </span>
              {cart.ids.length > 0 && (
                <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-gold-foreground">
                  {cart.ids.length}
                </span>
              )}
            </Link>
            <Link
              to="/about"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              About Us
            </Link>
            <Link
              to="/policies"
              onClick={closeMenu}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
            >
              <ShieldCheck className="h-4 w-4 text-gold" />
              Policy Centre
            </Link>

            <div className="my-2 border-t border-gold/20" />

                    {sessionReady && signedIn ? (
              <section
                aria-label="My Account"
                className="space-y-1 pt-2"
              >
                <p className="px-3 pb-2 text-xs font-bold uppercase tracking-widest text-gold">
                  MY ACCOUNT
                </p>

                <Link
                  to="/account"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <LayoutDashboard className="h-4 w-4 text-gold" />
                  My Dashboard
                </Link>

                <Link
                  to="/account/profile"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <User className="h-4 w-4 text-gold" />
                  My Profile
                </Link>

                <Link
                  to="/account/orders"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <Package className="h-4 w-4 text-gold" />
                  My Orders
                </Link>

                <Link
                  to="/account/delivery"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <Truck className="h-4 w-4 text-gold" />
                  Delivery Centre
                </Link>

                <Link
                  to="/account/addresses"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <MapPin className="h-4 w-4 text-gold" />
                  Delivery Addresses
                </Link>

                <Link
                  to="/account/notifications"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <Bell className="h-4 w-4 text-gold" />
                  Notifications & Offers
                </Link>

                <Link
                  to="/account/settings"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <Settings className="h-4 w-4 text-gold" />
                  Security & Privacy
                </Link>

                <Link
                  to="/account/wallet"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <Wallet className="h-4 w-4 text-gold" />
                  My Wallet
                </Link>

                <Link
                  to="/account/rewards"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <Gift className="h-4 w-4 text-gold" />
                  Q Points & Rewards
                </Link>

                <Link
                  to="/account/returns"
                  onClick={closeMenu}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                >
                  <CircleHelp className="h-4 w-4 text-gold" />
                  Help & Support
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void signOut();
                  }}
                  disabled={signingOut}
                  className="btn btn-gold mt-3 flex w-full items-center justify-center gap-2 py-3 font-bold disabled:opacity-60"
                >
                  {signingOut ? "Signing out..." : "Sign Out"}
                </button>
              </section>
            ) : (
              <div className="space-y-2 pt-1">
                <Link
                  to="/sign-in"
                  onClick={closeMenu}
                  className="btn btn-outline flex w-full items-center justify-center gap-2 py-3 font-semibold"
                >
                  <LogIn className="h-4 w-4" />
                  Sign in
                </Link>
                <Link
                  to="/sign-up"
                  onClick={closeMenu}
                  className="btn btn-gold flex w-full items-center justify-center gap-2 py-3 font-bold"
                >
                  <UserPlus className="h-4 w-4" />
                  Create account
                </Link>
              </div>
            )}

            <div className="mt-3 flex items-center gap-3 rounded-lg border border-border p-3 sm:hidden">
              <WorkspaceSwitcher />
              <p className="text-xs text-muted-foreground">
                Approved workspace access is checked against your assigned roles.
              </p>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}


/**
 * Guest welcome pop-up.
 * Appears at most twice per browser/device, across sessions.
 */
export function WelcomeBanner() {
  const { signedIn, sessionReady } = useCustomerSession();
  const [visible, setVisible] = useState(false);

  const STORAGE_KEY = "flejexa-guest-welcome-count-v2";
  const MAX_SHOWS = 2;

  useEffect(() => {
    if (!sessionReady || signedIn) {
      setVisible(false);
      return;
    }

    try {
      const storedCount = Number(
        localStorage.getItem(STORAGE_KEY) || "0"
      );

      const showCount = Number.isFinite(storedCount)
        ? storedCount
        : MAX_SHOWS;

      if (showCount >= MAX_SHOWS) {
        setVisible(false);
        return;
      }

      // Save the appearance immediately so reopening the site
      // or changing dashboards cannot trigger another appearance.
      localStorage.setItem(
        STORAGE_KEY,
        String(showCount + 1)
      );

      setVisible(true);
    } catch {
      // If persistent storage is unavailable, do not repeatedly
      // interrupt visitors with the welcome pop-up.
      setVisible(false);
    }
  }, [signedIn, sessionReady]);

  const dismiss = useCallback(() => {
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return;

    const timer = window.setTimeout(dismiss, 10000);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [visible, dismiss]);

  if (!sessionReady || signedIn || !visible) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-transparent p-3 pt-4 sm:pt-6">
      <button
        type="button"
        aria-label="Continue browsing as a guest"
        onClick={dismiss}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="flejexa-guest-welcome-title"
        className="relative z-10 w-full max-w-[560px] max-h-[85dvh] overflow-y-auto rounded-2xl border border-gold/50 bg-[#101010] text-white shadow-[0_0_35px_rgba(212,175,55,0.2)]"
      >
        <div className="flex items-center justify-between border-b border-gold/20 px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">
              Welcome to {BRAND.name}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Powered by {BRAND.poweredBy}
            </p>
          </div>

          <button
            type="button"
            onClick={dismiss}
            aria-label="Close welcome pop-up"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          <div>
            <h2
              id="flejexa-guest-welcome-title"
              className="text-2xl font-extrabold leading-tight text-gold sm:text-3xl"
            >
              Become Part of FleJexa.
            </h2>

            <p className="mt-2 text-sm font-bold tracking-wide text-white">
              Shop More. Save More. Get Rewarded.
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-300">
              Create your free account and discover more ways to shop,
              earn rewards, explore opportunities and grow with our community.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <Wallet className="h-5 w-5 shrink-0 text-gold" />
              <span className="text-sm text-slate-200">
                Wallet access and eligible bonuses
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <Gift className="h-5 w-5 shrink-0 text-gold" />
              <span className="text-sm text-slate-200">
                Rewards, special offers and gifts
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <Handshake className="h-5 w-5 shrink-0 text-gold" />
              <span className="text-sm text-slate-200">
                Partnership opportunities
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <Briefcase className="h-5 w-5 shrink-0 text-gold" />
              <span className="text-sm text-slate-200">
                Team and career opportunities
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <Link
              to="/sign-up"
              onClick={dismiss}
              className="btn btn-gold flex w-full justify-center"
            >
              <UserPlus className="h-4 w-4" />
              Create Your Account
            </Link>

            <div className="flex items-center justify-center gap-2">
              <span className="text-xs text-slate-400">
                Already a member?
              </span>
              <Link
                to="/sign-in"
                onClick={dismiss}
                className="text-sm font-semibold text-gold hover:underline"
              >
                Log in
              </Link>
            </div>

            <button
              type="button"
              onClick={dismiss}
              className="w-full py-2 text-xs font-medium text-slate-400 transition hover:text-white"
            >
              Continue exploring as a guest
            </button>
          </div>
        </div>
      </section>
    </div>
  );
                }

export function MobileTabBar({ visible }: { visible: boolean }) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  if (!visible) return null;

  const items = [
    { to: "/shop", hash: undefined, label: "Shop", icon: ShoppingBag },
    { to: "/sell", hash: undefined, label: "Partner", icon: Handshake },
    { to: "/shop", hash: "catalogue", label: "FJX Heat", icon: Flame },
    { to: "/policies", hash: undefined, label: "Policies", icon: ShieldCheck },
    { to: "/sign-in", hash: undefined, label: "My FJX", icon: User },
  ] as const;

  return (
    <nav
      aria-label="Guest navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-end border-t border-gold/30 bg-background px-1 pb-1 md:hidden"
    >
      {items.map(({ to, hash, label, icon: Icon }) => {
        const isHeat = label === "FJX Heat";

        const isActive =
          label === "My FJX"
            ? pathname === "/sign-in" || pathname === "/sign-up"
            : !isHeat && pathname === to;

        return (
          <Link
            key={label}
            to={to}
            hash={hash}
            activeOptions={{ exact: true }}
            className="relative flex min-h-14 flex-col items-center justify-end gap-1 text-[10px] font-medium text-muted-foreground"
          >
            {isHeat ? (
              <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-background bg-gradient-to-br from-yellow-300 via-gold to-amber-700 shadow-[0_0_18px_rgba(212,175,55,0.45)]">
                <Flame className="h-7 w-7 text-black" />
              </span>
            ) : (
              <Icon className="h-5 w-5" />
            )}

            <span className={isActive ? "text-gold" : "text-muted-foreground"}>
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SiteFooter({
  reserveBottomSpace = false,
}: {
  reserveBottomSpace?: boolean;
}) {
  const { signedIn, sessionReady } = useCustomerSession();
  const currentYear = new Date().getFullYear();
  const socialLinks = [
    {
      name: "WhatsApp",
      mark: <MessageCircle className="h-5 w-5" />,
      url: BRAND.contact.whatsappUrl,
    },
    { name: "Facebook", mark: "f", url: null },
    { name: "Instagram", mark: "◎", url: null },
    { name: "TikTok", mark: "♪", url: null },
    { name: "YouTube", mark: "▶", url: null },
  ];

  return (
        <footer
      className={`mt-8 border-t border-gold/30 bg-ink text-ink-foreground ${
        reserveBottomSpace ? "pb-24 md:pb-0" : ""
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="gold-rule mb-5" />

        <div className="flex flex-col items-center gap-5 text-center">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Connect with FleJexa
            </p>

            <div className="flex items-center justify-center gap-3">
              {socialLinks.map((social) =>
                social.url ? (
                  <a
                    key={social.name}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit FleJexa on ${social.name}`}
                    title={social.name}
                    className="grid h-10 w-10 place-items-center rounded-full border border-gold/30 bg-white/5 text-gold transition hover:border-gold hover:bg-gold hover:text-black"
                  >
                    {social.mark}
                  </a>
                ) : (
                  <span
                    key={social.name}
                    aria-label={`${social.name} link will be configured in the dashboard`}
                    title={`${social.name} — coming soon`}
                    className="grid h-10 w-10 cursor-default place-items-center rounded-full border border-gold/20 bg-white/5 text-lg font-bold text-slate-500"
                  >
                    {social.mark}
                  </span>
                ),
              )}
            </div>
          </div>

          <div className="w-full border-t border-gold/20 pt-4">
            <p className="text-xs font-medium text-slate-400">
              © {currentYear} {BRAND.name}. All rights reserved.
            </p>
          </div>

<div className="w-full border-t border-gold/20 pt-4">
  <p className="flex items-baseline justify-center gap-1.5">
    <span className="text-xs font-medium text-slate-400">
      Powered by
    </span>

    {sessionReady && signedIn ? (
      <Link
        to="/account/secure-access"
        aria-label="Open TJC-OS secure access"
        title="TJC-OS Secure Access"
        className="text-base font-extrabold tracking-wide text-gold transition-colors hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        {BRAND.poweredBy}
      </Link>
    ) : (
      <span className="text-base font-extrabold tracking-wide text-gold">
        {BRAND.poweredBy}
      </span>
    )}
  </p>
  </div>
          </div>
      </div>
    </footer>
  );
}

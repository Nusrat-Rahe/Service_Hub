"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CreditCard,
  ChevronRight,
  ChevronLeft,
  Hammer,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Paintbrush,
  PawPrint,
  PlugZap,
  Search,
  Sparkles,
  Star,
  UserRound,
  WashingMachine,
  Wrench,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { withUserAuth } from "@/components/auth/withUserAuth";
import { logoutUser } from "@/lib/auth";
import { getMyBookings, getServices, type BookingRecord, type ServiceRecord } from "@/lib/api";
import "./dashboard.css";

const serviceCategories: {
  name: string;
  description: string;
  icon: LucideIcon;
  color: string;
}[] = [
  {
    name: "Cleaning",
    description: "A fresh, comfortable home",
    icon: Sparkles,
    color: "mint",
  },
  {
    name: "Plumbing",
    description: "Leaks, fittings and repairs",
    icon: Wrench,
    color: "blue",
  },
  {
    name: "Electrical",
    description: "Lighting and household wiring",
    icon: PlugZap,
    color: "amber",
  },
  {
    name: "AC Repair",
    description: "Cooling service and maintenance",
    icon: Home,
    color: "lilac",
  },
  {
    name: "Painting",
    description: "Refresh your walls and rooms",
    icon: Paintbrush,
    color: "rose",
  },
  {
    name: "Pest Control",
    description: "Help keep unwanted pests away",
    icon: PawPrint,
    color: "lime",
  },
  {
    name: "Appliance Repair",
    description: "Help with household appliances",
    icon: WashingMachine,
    color: "cyan",
  },
  {
    name: "Moving & Shifting",
    description: "Help with your next move",
    icon: Hammer,
    color: "peach",
  },
];

const navigation: {
  name: string;
  href: string;
  icon: LucideIcon;
}[] = [
  { name: "Home", href: "/", icon: Home },
  { name: "Dashboard", href: "/user/dashboard", icon: LayoutDashboard },
  { name: "Browse Services", href: "/services", icon: Search },
  { name: "My Bookings", href: "/user/bookings", icon: CalendarDays },
  { name: "My Reviews", href: "/user/reviews", icon: Star },
  { name: "Support Center", href: "/user/support", icon: MessageSquareText },
  { name: "Payment History", href: "/user/payments", icon: CreditCard },
  { name: "Notifications", href: "/user/notifications", icon: Bell },
  { name: "Profile", href: "/user/profile", icon: UserRound },
];

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function Sidebar({
  isOpen,
  isCollapsed,
  onClose,
  onToggleCollapse,
  onLogout,
}: {
  isOpen: boolean;
  isCollapsed: boolean;
  onClose: () => void;
  onToggleCollapse: () => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {isOpen && (
        <button
          aria-label="Close navigation menu"
          className="customer-sidebar-backdrop"
          onClick={onClose}
          type="button"
        />
      )}
      <aside
        aria-label="Customer navigation"
        className={`customer-sidebar${isOpen ? " is-open" : ""}`}
      >
        <div className="customer-sidebar-brand-row">
          <Link
            aria-label="ServiceHub home"
            className="customer-brand"
            href="/"
            title={isCollapsed ? "ServiceHub home" : undefined}
            onClick={onClose}
          >
            <span className="customer-brand-icon">
              <Home aria-hidden="true" size={20} strokeWidth={2.2} />
            </span>
            <span>
              Service<span className="customer-brand-accent">Hub</span>
            </span>
          </Link>
          <button
            aria-label="Close navigation menu"
            className="customer-sidebar-close"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={19} />
          </button>
          <button
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="customer-sidebar-collapse"
            onClick={onToggleCollapse}
            type="button"
          >
            <ChevronLeft aria-hidden="true" size={17} />
          </button>
        </div>

        <p className="customer-sidebar-label">MENU</p>
        <nav className="customer-nav">
          {navigation.map(({ name, href, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/user/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`customer-nav-link${active ? " active" : ""}`}
                href={href}
                key={href}
                title={isCollapsed ? name : undefined}
                onClick={onClose}
              >
                <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
                <span>{name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="customer-sidebar-bottom">
          <div className="customer-support-card">
            <span className="customer-support-icon">
              <Heart aria-hidden="true" fill="currentColor" size={17} />
            </span>
            <strong>Need a hand?</strong>
            <p>View your conversations with our support team.</p>
            <Link href="/user/support" onClick={onClose}>
              Open support <ArrowRight aria-hidden="true" size={14} />
            </Link>
          </div>
          <button
            className="customer-sidebar-logout"
            onClick={onLogout}
            title={isCollapsed ? "Sign out" : undefined}
            type="button"
          >
            <LogOut aria-hidden="true" size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

function SearchBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const query = value.trim();
  const href = query
    ? `/services?q=${encodeURIComponent(query)}`
    : "/services";

  return (
    <div className="customer-search">
      <Search aria-hidden="true" size={19} />
      <input
        aria-label="Search services by category"
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => {
          if (value) onChange("");
        }}
        placeholder="What service do you need?"
        type="search"
        value={value}
      />
      {value && (
        <button
          aria-label="Clear search"
          className="customer-search-clear"
          onClick={() => onChange("")}
          type="button"
        >
          <X aria-hidden="true" size={17} />
        </button>
      )}
      <Link className="customer-search-button" href={href}>
        Search
      </Link>
    </div>
  );
}

function CategoryGrid({
  categories,
}: {
  categories: ServiceRecord[];
}) {
  if (!categories.length) {
    return (
      <p className="customer-no-results">
        No matching categories. Try a different search or browse all services.
      </p>
    );
  }

  return (
    <div className="customer-category-grid">
      {categories.map((service) => {
        const presentation = serviceCategories.find(
          (category) => category.name.toLowerCase() === service.name.toLowerCase(),
        ) ?? serviceCategories[1];
        const Icon = presentation.icon;
        return <Link className="customer-category-card" href={`/services?category=${encodeURIComponent(service.name)}`} key={service._id}>
          <span className={`customer-category-icon ${presentation.color}`}><Icon aria-hidden="true" size={22} strokeWidth={1.8} /></span>
          <span className="customer-category-copy"><strong>{service.name}</strong><small>{service.description}</small></span>
          <ChevronRight aria-hidden="true" className="customer-category-arrow" size={16} />
        </Link>;
      })}
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  action,
  href,
}: {
  eyebrow: string;
  title: string;
  action?: string;
  href?: string;
}) {
  return (
    <div className="customer-section-heading">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {action && href && (
        <Link href={href}>
          {action} <ChevronRight aria-hidden="true" size={16} />
        </Link>
      )}
    </div>
  );
}

function UserDashboardPage() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [search, setSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [serviceRecords, setServiceRecords] = useState<ServiceRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [dashboardError, setDashboardError] = useState("");
  const name = user?.fullName || "there";
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return serviceRecords;
    return serviceRecords.filter(
      ({ name, description, category }) =>
        `${name} ${description} ${category}`.toLowerCase().includes(query),
    );
  }, [search, serviceRecords]);
  const activeBookings = bookings.filter((booking) => !["Cancelled", "Completed"].includes(booking.status));
  const nextBooking = activeBookings[0];

  useEffect(() => {
    let active = true;
    Promise.all([getServices(), getMyBookings()])
      .then(([serviceResponse, bookingResponse]) => {
        if (!active) return;
        setServiceRecords(serviceResponse.services);
        setBookings(bookingResponse.bookings);
      })
      .catch((error: unknown) => {
        if (active) setDashboardError(error instanceof Error ? error.message : "Could not load your dashboard.");
      });
    return () => { active = false; };
  }, []);

  async function handleLogout() {
    try {
      await logoutUser();
      setUser(null);
      router.replace("/");
    } catch (error) {
      console.error("Could not sign out.", error);
    }
  }

  return (
    <div className={`customer-dashboard${sidebarCollapsed ? " is-collapsed" : ""}`}>
      <Sidebar
        isCollapsed={sidebarCollapsed}
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onLogout={handleLogout}
      />
      <main className="customer-dashboard-main">
        <header className="customer-header">
          <button
            aria-expanded={mobileNavOpen}
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            className="customer-mobile-menu"
            onClick={() => setMobileNavOpen(true)}
            type="button"
          >
            <Menu aria-hidden="true" size={21} />
          </button>
          <div className="customer-header-title">
            <span className="customer-date">{today}</span>
            <h1>Dashboard</h1>
          </div>
          <div className="customer-header-actions">
            <div className="customer-user-chip">
              <Link
                aria-label={`View ${name}'s profile`}
                className="customer-user-profile-link"
                href="/user/profile"
              >
                <span aria-hidden="true" className="customer-user-avatar">
                  {getInitials(name)}
                </span>
                <span className="customer-user-copy">
                  <strong>{name}</strong>
                </span>
              </Link>
            </div>
          </div>
        </header>

        <div className="customer-dashboard-content">
          <section aria-label="Browse services" className="customer-search-row">
            <SearchBar onChange={setSearch} value={search} />
            <Link className="customer-book-service-button" href="/services">
              <span className="customer-book-service-icon">
                <Sparkles aria-hidden="true" size={17} />
              </span>
              Browse services
              <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </section>

          {dashboardError && <p className="customer-dashboard-error" role="alert">{dashboardError}</p>}
          <section aria-labelledby="bookings-title" className="customer-bookings-notice">
            <span className="customer-bookings-notice-icon">
              <CalendarDays aria-hidden="true" size={20} />
            </span>
            <div>
              <span className="customer-notice-label">MY BOOKINGS</span>
              <h2 id="bookings-title">{activeBookings.length ? `${activeBookings.length} active booking${activeBookings.length === 1 ? "" : "s"}` : "Ready to book your next service?"}</h2>
              <p>{nextBooking ? `${nextBooking.serviceName} · ${new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(nextBooking.date))} · ${nextBooking.status} · ${nextBooking.assignmentStatus === "Assigned" ? "Staff assigned" : "Awaiting staff assignment"}` : "Your booking requests and history will appear here."}</p>
            </div>
            <Link className="customer-bookings-notice-action" href="/user/bookings">View my bookings <ChevronRight size={15} /></Link>
          </section>

          <section aria-label="Service categories" className="customer-section">
            <SectionHeading
              eyebrow="AVAILABLE IN THE SERVICE DIRECTORY"
              title={
                search ? "Matching service categories" : "Browse service categories"
              }
            />
            <CategoryGrid categories={filteredCategories} />
          </section>

          <section
            aria-label="Your account"
            className="customer-account-section"
          >
            <SectionHeading
              eyebrow="YOUR ACCOUNT"
              title="Account details"
            />
            <Link className="customer-account-card" href="/user/profile">
              <span aria-hidden="true" className="customer-account-avatar">
                {getInitials(name)}
              </span>
              <div className="customer-account-copy">
                <strong>{user?.fullName}</strong>
                <span>{user?.email}</span>
              </div>
              <span className="customer-account-status">View profile</span>
            </Link>
          </section>

          <footer className="customer-dashboard-footer">
            <span>© {new Date().getFullYear()} ServiceHub</span>
            <span>Trusted help for your home</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default withUserAuth(UserDashboardPage);

export const ownerNav = [
  { label: "Tableau de bord", href: "/owner/dashboard", icon: "LayoutDashboard" },
  { label: "Cabinets", href: "/owner/clinics", icon: "Building2" },
  { label: "Plans", href: "/owner/plans", icon: "ClipboardList" },
  { label: "Paiements", href: "/owner/payments", icon: "Wallet" },
];

export const cabinetNav = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  {
    label: "Patients",
    href: "/patients",
    icon: "UsersRound",
    permission: "patients.view",
  },
  {
    label: "Rendez-vous",
    href: "/appointments",
    icon: "CalendarDays",
    permission: "appointments.view",
  },
  {
    label: "Bibliothèque",
    href: "/library",
    icon: "FolderHeart",
    permission: "activities.view",
  },
  {
    label: "Facturation",
    href: "/billing",
    icon: "Receipt",
    permission: ["packages.view", "patient_packages.view", "payments.view"],
  },
  // { label: "Appointments", href: "/appointments", icon: "CalendarDays" },
  // { label: "Sessions", href: "/sessions", icon: "Clock3" },
  // { label: "Clinical Records", href: "/clinical-records", icon: "FolderHeart" },
  // { label: "Activities", href: "/activities", icon: "Puzzle" },
  // { label: "Home Programs", href: "/home-programs", icon: "House" },
  {
    label: "Users & Roles",
    href: "/users",
    icon: "UsersRound",
    permission: "users.view",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "Settings2",
  },
];

export const familyNav = [
  { label: "Home", href: "/home", icon: "House" },
  { label: "Activities", href: "/activities", icon: "Puzzle" },
  { label: "Appointments", href: "/appointments", icon: "CalendarDays" },
  { label: "Progress", href: "/progress", icon: "ChartNoAxesColumnIncreasing" },
  { label: "Account", href: "/account", icon: "CircleUserRound" },
];

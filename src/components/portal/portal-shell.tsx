"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileBarChart2,
  FileText,
  GalleryHorizontalEnd,
  GraduationCap,
  Home,
  Images,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Newspaper,
  ReceiptText,
  ScrollText,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { cn, initials } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/constants";

type NavItem = { href: string; label: string; icon: LucideIcon };
type NavGroup = { title: string; items: NavItem[] };

const ADMIN_NAV: NavGroup[] = [
  {
    title: "Ерөнхий",
    items: [
      { href: "/admin/dashboard", label: "Хянах самбар", icon: LayoutDashboard },
      { href: "/admin/notifications", label: "Мэдэгдэл", icon: Bell },
    ],
  },
  {
    title: "Хүмүүс",
    items: [
      { href: "/admin/students", label: "Сурагчид", icon: GraduationCap },
      { href: "/admin/teachers", label: "Багш нар", icon: Users },
      { href: "/admin/applications", label: "Бүртгэлийн хүсэлт", icon: ClipboardList },
    ],
  },
  {
    title: "Сургалт",
    items: [
      { href: "/admin/courses", label: "Сургалтууд", icon: BookOpen },
      { href: "/admin/classes", label: "Бүлгүүд", icon: Users },
      { href: "/admin/attendance", label: "Ирц", icon: CalendarCheck2 },
      { href: "/admin/grades", label: "Дүн", icon: Award },
      { href: "/admin/homework", label: "Даалгавар", icon: FileText },
      { href: "/admin/announcements", label: "Зарлал", icon: Megaphone },
    ],
  },
  {
    title: "Санхүү ба баримт",
    items: [
      { href: "/admin/payments", label: "Төлбөр", icon: CreditCard },
      { href: "/admin/certificates", label: "Сертификат", icon: ScrollText },
      { href: "/admin/reports", label: "Тайлан", icon: FileBarChart2 },
    ],
  },
  {
    title: "Контент",
    items: [
      { href: "/admin/news", label: "Мэдээ", icon: Newspaper },
      { href: "/admin/gallery", label: "Цомог", icon: Images },
    ],
  },
  {
    title: "Систем",
    items: [
      { href: "/admin/settings", label: "Тохиргоо", icon: Settings },
      { href: "/admin/audit-logs", label: "Аудитын бүртгэл", icon: ShieldCheck },
    ],
  },
];

const TEACHER_NAV: NavGroup[] = [
  {
    title: "Ерөнхий",
    items: [
      { href: "/teacher/dashboard", label: "Хянах самбар", icon: LayoutDashboard },
      { href: "/teacher/my-classes", label: "Миний бүлгүүд", icon: Users },
      { href: "/teacher/students", label: "Сурагчид", icon: GraduationCap },
    ],
  },
  {
    title: "Хичээлийн үйл ажиллагаа",
    items: [
      { href: "/teacher/attendance", label: "Ирц бүртгэх", icon: CalendarCheck2 },
      { href: "/teacher/grades", label: "Дүн", icon: Award },
      { href: "/teacher/homework", label: "Даалгавар", icon: FileText },
      { href: "/teacher/announcements", label: "Зарлал", icon: Megaphone },
    ],
  },
  {
    title: "Хувийн",
    items: [{ href: "/teacher/profile", label: "Профайл", icon: UserCog }],
  },
];

const STUDENT_NAV: NavGroup[] = [
  {
    title: "Ерөнхий",
    items: [
      { href: "/student/dashboard", label: "Хянах самбар", icon: Home },
      { href: "/student/schedule", label: "Хуваарь", icon: CalendarDays },
      { href: "/student/announcements", label: "Зарлал", icon: Megaphone },
    ],
  },
  {
    title: "Суралцах",
    items: [
      { href: "/student/my-classes", label: "Миний хичээлүүд", icon: BookOpen },
      { href: "/student/attendance", label: "Ирц", icon: CalendarCheck2 },
      { href: "/student/grades", label: "Дүн", icon: Award },
      { href: "/student/homework", label: "Даалгавар", icon: FileText },
    ],
  },
  {
    title: "Хувийн",
    items: [{ href: "/student/profile", label: "Профайл", icon: UserCog }],
  },
];

function navFor(role: string): NavGroup[] {
  if (role === "ADMIN") return ADMIN_NAV;
  if (role === "TEACHER") return TEACHER_NAV;
  return STUDENT_NAV;
}

export function PortalShell({
  role,
  user,
  unread,
  children,
}: {
  role: "ADMIN" | "TEACHER" | "STUDENT";
  user: { firstName: string; lastName: string; email: string };
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = navFor(role);
  const home = role === "ADMIN" ? "/admin/dashboard" : role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard";
  const fullName = `${user.lastName} ${user.firstName}`.trim();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const sidebar = (
    <div className="flex h-full flex-col bg-brand-deeper text-emerald-50/75">
      <div className="flex h-[72px] shrink-0 items-center justify-between px-5">
        <Link href={home} className="inline-flex items-center gap-2.5 rounded-xl bg-white px-3 py-2" aria-label="ZUV Office портал">
          <Logo href={null} className="h-8" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-emerald-100/70 hover:bg-white/10 lg:hidden"
          aria-label="Цэс хаах"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mx-5 mb-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-lime/15 text-brand-lime">
          {role === "ADMIN" ? <ShieldCheck className="h-4 w-4" /> : role === "TEACHER" ? <UserCheck className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
        </span>
        <span className="text-[12px] font-semibold text-white">{ROLE_LABELS[role]} портал</span>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Порталын цэс">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="mb-1.5 px-3 text-[10.5px] font-bold uppercase tracking-[0.16em] text-emerald-100/35">{g.title}</p>
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition",
                      active
                        ? "bg-brand-lime text-brand-deeper shadow-[0_6px_18px_-8px_rgba(215,241,113,0.55)]"
                        : "text-emerald-50/70 hover:bg-white/[0.07] hover:text-white",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <item.icon className={cn("h-[17px] w-[17px] shrink-0", active ? "text-brand-deeper" : "text-emerald-100/50 group-hover:text-brand-mint")} />
                    <span className="truncate">{item.label}</span>
                    {item.href.endsWith("/notifications") && unread > 0 && (
                      <span className={cn("ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold", active ? "bg-brand-deeper text-brand-lime" : "bg-brand-lime text-brand-deeper")}>
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-lime text-[11px] font-bold text-brand-deeper">
            {initials(user.firstName, user.lastName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">{fullName}</p>
            <p className="truncate text-[11px] text-emerald-100/45">{user.email}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-100/55 transition hover:bg-white/10 hover:text-white"
              aria-label="Системээс гарах"
              title="Гарах"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-brand-deeper/60 backdrop-blur-sm" onClick={() => setOpen(false)} aria-label="Цэс хаах" />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] shadow-float">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <header className="no-print sticky top-0 z-30 flex h-[64px] items-center justify-between gap-3 border-b border-emerald-950/[0.06] bg-white/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 lg:hidden"
              aria-label="Цэс нээх"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="hidden items-center gap-1.5 text-[12.5px] font-medium text-slate-500 transition hover:text-emerald-700 sm:inline-flex">
              <Home className="h-3.5 w-3.5" /> Нийтийн вэбсайт
            </Link>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">{ROLE_LABELS[role]}</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={role === "ADMIN" ? "/admin/notifications" : role === "TEACHER" ? "/teacher/announcements" : "/student/announcements"}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-emerald-700"
              aria-label="Мэдэгдэл"
            >
              <Bell className="h-4.5 w-4.5" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <Link
              href={role === "ADMIN" ? "/admin/settings" : role === "TEACHER" ? "/teacher/profile" : "/student/profile"}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 transition hover:bg-slate-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-deeper text-[11px] font-bold text-brand-lime">
                {initials(user.firstName, user.lastName)}
              </span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[130px] truncate text-[12.5px] font-semibold text-slate-800">{fullName}</span>
                <span className="block text-[10.5px] text-slate-400">{ROLE_LABELS[role]}</span>
              </span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}


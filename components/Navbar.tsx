'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

interface UserProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
}
interface NotificationItem {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

function Icon({ name, className = 'h-4 w-4' }: { name: 'bell' | 'menu' | 'close' | 'chevron' | 'user' | 'grid' | 'plus' | 'briefcase' | 'shield' | 'logout'; className?: string }) {
  const paths: Record<string, ReactNode> = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    chevron: <path d="m7 10 5 5 5-5" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    briefcase: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>;
}

function NavbarContent() {
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  async function loadNotifications() {
    const res = await fetch('/api/notifications');
    if (!res.ok) return;
    const data = await res.json();
    if (data.status === 'ok') {
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/profile');
        if (res.ok) {
          const data = await res.json();
          if (active && data.status === 'ok') {
            setProfile(data.profile);
            await loadNotifications();
          }
        }
      } catch {
        // The public navigation remains usable when account data is unavailable.
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setShowNotif(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setShowNotif(false);
        setMobileMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowNotif(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  async function markAllRead() {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mark_all: true }),
    });
    if (res.ok) {
      setUnreadCount(0);
      setNotifications((items) => items.map((item) => ({ ...item, is_read: true })));
    }
  }

  async function markRead(id: string) {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notification_id: id }),
    });
    if (res.ok) {
      setNotifications((items) => items.map((item) => item.id === id ? { ...item, is_read: true } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
    }
  }

  const links = [
    { href: '/', label: 'প্রোভাইডার খুঁজুন', icon: 'grid' as const },
    ...(profile ? [
      { href: '/requests/new', label: 'কাজ পোস্ট করুন', icon: 'plus' as const },
      { href: '/dashboard', label: 'ড্যাশবোর্ড', icon: 'briefcase' as const },
      { href: '/provider', label: 'প্রোভাইডার হোন', icon: 'shield' as const },
    ] : []),
  ];

  const linkClass = (href: string) => `rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition ${pathname === href ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50 hover:text-emerald-800'}`;

  return (
    <header ref={headerRef} className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3" aria-label="ShipBondhu home">
          <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-emerald-600 to-teal-800 text-sm font-black tracking-tight text-white shadow-lg shadow-emerald-900/15 transition group-hover:-rotate-3">SB</span>
          <span className="leading-tight"><span className="block text-[17px] font-extrabold tracking-tight text-slate-950">ShipBondhu<span className="text-emerald-700">.</span></span><span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[.18em] text-slate-400">Local help, closer</span></span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((item) => <Link key={item.href} href={item.href} className={linkClass(item.href)}>{item.label}</Link>)}
          {profile?.is_admin && <Link href="/admin" className={`ml-1 inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition ${pathname === '/admin' ? 'bg-amber-100 text-amber-900' : 'text-amber-800 hover:bg-amber-50'}`}><Icon name="shield" className="h-4 w-4" /> Admin</Link>}
        </nav>

        <div className="flex items-center gap-2">
          {loading ? <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-100" /> : profile ? (
            <>
              <div className="relative">
                <button type="button" onClick={() => { setShowNotif((v) => !v); setMobileMenuOpen(false); if (!showNotif) loadNotifications(); }} aria-label="নোটিফিকেশন" aria-expanded={showNotif} className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800">
                  <Icon name="bell" className="h-[18px] w-[18px]" />
                  {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 text-[9px] font-extrabold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}
                </button>
                {showNotif && <div className="absolute right-0 top-14 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(15,23,42,.16)]">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4"><div><h3 className="text-sm font-extrabold text-slate-900">নোটিফিকেশন</h3><p className="mt-0.5 text-[11px] text-slate-400">{unreadCount}টি অপঠিত</p></div>{unreadCount > 0 && <button onClick={markAllRead} className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900">সব পড়েছি</button>}</div>
                  <div className="max-h-[min(420px,65vh)] overflow-y-auto">
                    {notifications.length === 0 ? <div className="px-5 py-10 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><Icon name="bell" className="h-5 w-5" /></div><p className="mt-3 text-xs font-semibold text-slate-600">এখনো কোনো নোটিফিকেশন নেই</p></div> : notifications.map((item) => <button key={item.id} onClick={() => !item.is_read && markRead(item.id)} className={`block w-full border-b border-slate-50 px-4 py-3.5 text-left transition hover:bg-slate-50 ${item.is_read ? 'bg-white' : 'bg-emerald-50/60'}`}><div className="flex items-start gap-2.5"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.is_read ? 'bg-slate-200' : 'bg-emerald-500'}`} /><span className="min-w-0"><span className="block text-xs font-bold text-slate-800">{item.title}</span><span className="mt-1 block text-[11px] leading-5 text-slate-500">{item.body}</span><span className="mt-1.5 block text-[10px] text-slate-400">{new Date(item.created_at).toLocaleString('bn-BD', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></span></div></button>)}
                  </div>
                </div>}
              </div>
              <Link href="/profile" className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 transition hover:border-emerald-200 hover:bg-emerald-50/50 sm:flex">
                {profile.avatar_url ? <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-lg object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-xs font-extrabold text-emerald-800">{(profile.full_name || 'U').charAt(0).toUpperCase()}</span>}
                <span className="max-w-28 truncate text-xs font-bold text-slate-700">{profile.full_name || 'আমার প্রোফাইল'}</span><Icon name="chevron" className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <form action="/api/auth/google/logout" method="POST" className="hidden xl:block"><button type="submit" aria-label="লগআউট" title="লগআউট" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"><Icon name="logout" /></button></form>
            </>
          ) : <a href="/api/auth/google" className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-emerald-900 sm:px-5 sm:text-sm">লগইন করুন <span aria-hidden="true">↗</span></a>}
          <button type="button" onClick={() => { setMobileMenuOpen((v) => !v); setShowNotif(false); }} aria-label={mobileMenuOpen ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন'} aria-expanded={mobileMenuOpen} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 lg:hidden"><Icon name={mobileMenuOpen ? 'close' : 'menu'} className="h-5 w-5" /></button>
        </div>
      </div>

      {mobileMenuOpen && <div className="border-t border-slate-100 bg-white px-4 py-4 shadow-xl lg:hidden"><nav className="mx-auto flex max-w-7xl flex-col gap-1">{links.map((item) => <Link key={item.href} href={item.href} className={linkClass(item.href)}>{item.label}</Link>)}{profile?.is_admin && <Link href="/admin" className={linkClass('/admin')}>Admin Panel</Link>}{profile && <><Link href="/profile" className={linkClass('/profile')}>আমার প্রোফাইল</Link><form action="/api/auth/google/logout" method="POST" className="pt-2"><button type="submit" className="w-full rounded-xl border border-rose-100 px-3.5 py-3 text-left text-xs font-bold text-rose-600 hover:bg-rose-50">লগআউট</button></form></>}</nav></div>}
    </header>
  );
}

export default function Navbar() {
  return <Suspense fallback={<header className="sticky top-0 z-50 h-[76px] border-b border-slate-200 bg-white/90"><div className="mx-auto flex h-full max-w-7xl items-center px-6"><div className="h-9 w-36 animate-pulse rounded-xl bg-slate-100" /></div></header>}><NavbarContent /></Suspense>;
}

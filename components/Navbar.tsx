'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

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

function NavbarContent() {
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const headerRef = useRef<HTMLElement>(null);

  // ১. ইউজার প্রোফাইল ও নোটিফিকেশন লোড করা
  useEffect(() => {
    let active = true;

    async function loadUserAndNotifications() {
      try {
        const res = await fetch('/api/profile');
        if (!res.ok) {
          if (active) setLoading(false);
          return;
        }
        const data = await res.json();
        if (active && data.status === 'ok' && data.profile) {
          setProfile(data.profile);

          const notifRes = await fetch('/api/notifications');
          if (notifRes.ok) {
            const notifData = await notifRes.json();
            if (active && notifData.status === 'ok') {
              setNotifications(notifData.notifications || []);
              setUnreadCount(notifData.unread_count || 0);
            }
          }
        }
      } catch {
        // নেটওয়ার্ক এরর ইগনোর করা হলো
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUserAndNotifications();
    return () => {
      active = false;
    };
  }, []);

  // ২. পেজ পরিবর্তন হলে খোলা মেনু ও ড্রপডাউন বন্ধ করা
  useEffect(() => {
    setShowNotif(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  // ৩. বাইরে ক্লিক করলে নোটিফিকেশন ড্রপডাউন ও মোবাইল মেনু বন্ধ করা
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setShowNotif(false);
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  async function handleMarkAllRead() {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mark_all: true }),
    });
    if (res.ok) {
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  function navLinkClass(href: string) {
    const isActive = pathname === href;
    return isActive
      ? 'font-semibold text-emerald-600'
      : 'text-slate-600 hover:text-emerald-600';
  }

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        {/* ব্র্যান্ড লোগো ও ডেস্কটপ মেনু */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-xl font-bold text-emerald-600"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-extrabold text-white">
              SB
            </span>
            <span>ShipBondhu</span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium md:flex">
            <Link href="/" className={navLinkClass('/')}>
              প্রোভাইডার খুঁজুন
            </Link>
            {profile && (
              <>
                <Link href="/requests/new" className={navLinkClass('/requests/new')}>
                  কাজ পোস্ট করুন
                </Link>
                <Link href="/dashboard" className={navLinkClass('/dashboard')}>
                  আমার ড্যাশবোর্ড
                </Link>
                <Link href="/provider" className={navLinkClass('/provider')}>
                  প্রোভাইডার প্যানেল
                </Link>
                {profile.is_admin && (
                  <Link
                    href="/admin"
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      pathname === '/admin'
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                    }`}
                  >
                    Admin
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>

        {/* ডান পাশের Auth, Notification ও Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          {loading ? (
            <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-200" />
          ) : profile ? (
            <>
              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotif((prev) => !prev);
                    setMobileMenuOpen(false);
                  }}
                  className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"
                  aria-label="Notifications"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                    />
                  </svg>
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotif && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                      <span className="text-sm font-semibold text-slate-800">নোটিফিকেশন</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-medium text-emerald-600 hover:underline"
                        >
                          সব পড়া হয়েছে
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-slate-500">
                          কোনো নোটিফিকেশন নেই
                        </p>
                      ) : (
                        notifications.map((item) => (
                          <div
                            key={item.id}
                            className={`px-4 py-3 text-xs ${item.is_read ? 'bg-white' : 'bg-emerald-50/60'}`}
                          >
                            <p className="font-semibold text-slate-800">{item.title}</p>
                            <p className="mt-0.5 text-slate-600">{item.body}</p>
                            {item.created_at && (
                              <p className="mt-1 text-[10px] text-slate-400">
                                {new Date(item.created_at).toLocaleString('bn-BD', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* ইউজার প্রোফাইল লিংক (/profile) */}
              <Link
                href="/profile"
                title="আমার প্রোফাইল"
                className={`flex items-center gap-2 rounded-lg px-2 py-1 transition ${
                  pathname === '/profile'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'hover:bg-slate-100'
                }`}
              >
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name || 'User'}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                    {(profile.full_name || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden text-sm font-medium text-slate-700 sm:inline">
                  {profile.full_name || 'User'}
                </span>
              </Link>

              <form action="/api/auth/google/logout" method="POST" className="hidden sm:block">
                <button
                  type="submit"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Logout
                </button>
              </form>
            </>
          ) : (
            <a
              href="/api/auth/google"
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 sm:px-4 sm:text-sm"
            >
              Google দিয়ে লগইন
            </a>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
              setShowNotif(false);
            }}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 py-3 shadow-md md:hidden">
          <nav className="flex flex-col space-y-2 text-sm font-medium">
            <Link href="/" className={`rounded-lg px-2 py-1.5 ${navLinkClass('/')}`}>
              প্রোভাইডার খুঁজুন
            </Link>
            {profile && (
              <>
                <Link
                  href="/requests/new"
                  className={`rounded-lg px-2 py-1.5 ${navLinkClass('/requests/new')}`}
                >
                  কাজ পোস্ট করুন
                </Link>
                <Link
                  href="/dashboard"
                  className={`rounded-lg px-2 py-1.5 ${navLinkClass('/dashboard')}`}
                >
                  আমার ড্যাশবোর্ড
                </Link>
                <Link
                  href="/provider"
                  className={`rounded-lg px-2 py-1.5 ${navLinkClass('/provider')}`}
                >
                  প্রোভাইডার প্যানেল
                </Link>
                <Link
                  href="/profile"
                  className={`rounded-lg px-2 py-1.5 ${navLinkClass('/profile')}`}
                >
                  আমার প্রোফাইল
                </Link>
                {profile.is_admin && (
                  <Link
                    href="/admin"
                    className="rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-800"
                  >
                    Admin Panel
                  </Link>
                )}
                <form action="/api/auth/google/logout" method="POST" className="pt-1">
                  <button
                    type="submit"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Logout
                  </button>
                </form>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

export default function Navbar() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
            <div className="h-8 w-36 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-200" />
          </div>
        </header>
      }
    >
      <NavbarContent />
    </Suspense>
  );
}
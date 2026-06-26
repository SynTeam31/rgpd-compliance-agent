'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Shield, LayoutDashboard, Search, FileSpreadsheet, Settings, CreditCard, ArrowLeft, Menu, X, Key, LogOut, User, Sparkles, CheckCircle2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface SidebarLinkProps {
  href: string;
  icon: React.ComponentType<any>;
  label: string;
  active: boolean;
  onClick?: () => void;
}

function SidebarLink({ href, icon: Icon, label, active, onClick }: SidebarLinkProps) {
  return (
    <Link 
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
        active 
          ? 'bg-indigo-600/20 text-indigo-300 border-l-2 border-indigo-500 shadow-lg shadow-indigo-600/5' 
          : 'text-slate-400 hover:text-white hover:bg-white/5'
      }`}
    >
      <Icon className={`w-5 h-5 ${active ? 'text-indigo-400' : 'text-slate-400'}`} />
      <span>{label}</span>
    </Link>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string>('Votre PME');
  const [isDemo, setIsDemo] = useState(true);

  // Check authentication and load profile
  useEffect(() => {
    const checkAuth = async () => {
      const configured = isSupabaseConfigured();
      setIsDemo(!configured);

      if (!configured) {
        // Fallback for demo mode
        setCompanyName(localStorage.getItem('rgpd_company_name') || 'Votre PME');
        setLoading(false);
        return;
      }

      // Check active Supabase session
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        // Redirect to login if not authenticated
        router.push('/login');
        return;
      }

      setUserEmail(session.user.email || null);
      
      // Load user profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_name')
        .eq('id', session.user.id)
        .single();
      
      if (profile?.company_name) {
        setCompanyName(profile.company_name);
        localStorage.setItem('rgpd_company_name', profile.company_name);
      } else {
        // Fallback to local name or metadata
        const metaName = session.user.user_metadata?.company_name;
        if (metaName) {
          setCompanyName(metaName);
          localStorage.setItem('rgpd_company_name', metaName);
        } else {
          setCompanyName(localStorage.getItem('rgpd_company_name') || 'Votre PME');
        }
      }

      setLoading(false);
    };

    checkAuth();

    // Set up auth state change listener
    if (isSupabaseConfigured()) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          router.push('/login');
        } else if (session) {
          setUserEmail(session.user.email || null);
          const metaName = session.user.user_metadata?.company_name;
          if (metaName) {
            setCompanyName(metaName);
          }
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [router]);

  // Check if user has configured any API keys
  useEffect(() => {
    const checkKeys = () => {
      const provider = localStorage.getItem('rgpd_ai_provider');
      const key = localStorage.getItem(`rgpd_api_key_${provider}`);
      setHasApiKey(!!(provider && (key || provider === 'custom')));
    };

    checkKeys();
    // Listen for storage updates
    window.addEventListener('storage', checkKeys);
    return () => window.removeEventListener('storage', checkKeys);
  }, [pathname]);

  const handleSignOut = async () => {
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut();
    }
    router.push('/login');
  };

  const navItems = [
    { href: '/dashboard', icon: LayoutDashboard, label: "Vue d'ensemble" },
    { href: '/dashboard/audit', icon: Search, label: "Audit de site & Textes" },
    { href: '/dashboard/register', icon: FileSpreadsheet, label: "Registre de traitement" },
    { href: '/dashboard/settings', icon: Settings, label: "Configuration API" },
    { href: '/dashboard/billing', icon: CreditCard, label: "Abonnement & Offres" },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080f] text-slate-100 flex flex-col justify-center items-center">
        <div className="flex flex-col items-center gap-4">
          <Shield className="w-12 h-12 text-indigo-500 animate-pulse" />
          <p className="text-sm text-slate-400">Chargement de votre espace sécurisé...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080f] text-slate-100 flex flex-col md:flex-row">
      
      {/* MOBILE HEADER */}
      <header className="md:hidden flex items-center justify-between px-6 py-4 border-b border-white/5 glass-panel sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-indigo-500" />
          <span className="font-display font-bold text-lg text-gradient">RGPD <span className="text-cyan-400">Agent</span></span>
        </div>
        <button 
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1 text-slate-400 hover:text-white focus:outline-none"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* SIDEBAR NAVIGATION (Desktop) */}
      <aside className={`fixed inset-y-0 left-0 z-30 w-64 glass-panel border-r border-white/5 flex flex-col justify-between transform md:translate-x-0 transition-transform duration-300 ease-in-out md:static md:h-screen shrink-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-6">
          <div className="flex items-center gap-2 mb-8 hidden md:flex">
            <Shield className="w-8 h-8 text-indigo-500" />
            <span className="font-display font-bold text-xl text-gradient">RGPD <span className="text-cyan-400">Agent</span></span>
          </div>

          {/* User profile details */}
          <div className="mb-6 p-4 rounded-2xl bg-slate-950/40 border border-white/5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="overflow-hidden">
              <span className="block text-xs font-bold text-white truncate">{companyName}</span>
              <span className="block text-[10px] text-slate-500 truncate">
                {isDemo ? 'Mode Démo (Local)' : userEmail}
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-2">
            {navItems.map((item) => (
              <SidebarLink 
                key={item.href}
                href={item.href}
                icon={item.icon}
                label={item.label}
                active={pathname === item.href}
                onClick={() => setMobileOpen(false)}
              />
            ))}
          </nav>
        </div>

        {/* Sidebar Footer (Status details & logout) */}
        <div className="p-6 border-t border-white/5 bg-slate-950/20 space-y-3">
          
          {/* Demo vs Cloud Status */}
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-950 border border-white/5 text-xs">
            {isDemo ? (
              <>
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <div>
                  <span className="block text-[10px] text-slate-500 font-semibold uppercase">Hébergement</span>
                  <span className="text-amber-400 font-semibold">Sauvegarde locale</span>
                </div>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="block text-[10px] text-slate-500 font-semibold uppercase">Synchronisation</span>
                  <span className="text-emerald-400 font-semibold">Base cloud active</span>
                </div>
              </>
            )}
          </div>

          {/* API Keys Status */}
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-950 border border-white/5 text-xs">
            <Key className={`w-4 h-4 shrink-0 ${hasApiKey ? 'text-emerald-400' : 'text-amber-400 animate-pulse'}`} />
            <div className="overflow-hidden text-ellipsis whitespace-nowrap">
              <span className="block text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Statut API Clés</span>
              <span className={hasApiKey ? 'text-emerald-400' : 'text-amber-400 font-medium'}>
                {hasApiKey ? 'IA Configurée' : 'Clé API requise'}
              </span>
            </div>
          </div>

          {/* Sign Out / Return Button */}
          <div className="flex gap-2">
            <button 
              onClick={handleSignOut}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-rose-500/10 hover:text-rose-400 text-xs font-semibold text-slate-300 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {isDemo ? 'Quitter' : 'Déconnexion'}
            </button>
            
            <Link 
              href="/" 
              className="p-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 transition flex items-center justify-center"
              title="Retour au site vitrine"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </aside>

      {/* BACKGROUND SHADOW OVERLAY (Mobile) */}
      {mobileOpen && (
        <div 
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
        ></div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-grow h-screen overflow-y-auto p-6 md:p-12 relative">
        <div className="max-w-5xl mx-auto">
          {children}
        </div>
      </main>

    </div>
  );
}


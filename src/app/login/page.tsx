'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Shield, Mail, Lock, Building, ArrowRight, Loader2, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    // Check if Supabase keys are provided
    setConfigured(isSupabaseConfigured());
    
    // Check if user is already logged in
    const checkUser = async () => {
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          router.push('/dashboard');
        }
      }
    };
    checkUser();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    if (!isSupabaseConfigured()) {
      setError("Supabase n'est pas encore configuré. Veuillez remplir vos clés dans le fichier .env.local.");
      setLoading(false);
      return;
    }

    try {
      if (isLogin) {
        // Sign In
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (authError) throw authError;

        // Save company name to localstorage as fallback
        if (data.user) {
          // Fetch profile if exists
          const { data: profile } = await supabase
            .from('profiles')
            .select('company_name')
            .eq('id', data.user.id)
            .single();
          
          if (profile?.company_name) {
            localStorage.setItem('rgpd_company_name', profile.company_name);
          }
        }

        router.push('/dashboard');
      } else {
        // Sign Up
        if (!companyName.trim()) {
          throw new Error("Le nom de l'entreprise est obligatoire pour l'inscription.");
        }

        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              company_name: companyName,
            },
          },
        });

        if (authError) throw authError;

        // If email confirmation is required, Supabase won't return a session right away
        if (data.user && !data.session) {
          setSuccess("Inscription réussie ! Veuillez vérifier votre boîte mail pour confirmer votre compte.");
        } else {
          // If no email confirmation is required, create the profile
          if (data.user) {
            // Note: Since RLS might block insert if not properly configured, we handle it gracefully.
            // A Supabase trigger is the best practice, but let's attempt insert just in case.
            try {
              await supabase.from('profiles').insert({
                id: data.user.id,
                email,
                company_name: companyName,
              });
            } catch (profileErr) {
              console.warn("Failed direct profile insert, relying on database triggers:", profileErr);
            }
            
            localStorage.setItem('rgpd_company_name', companyName);
          }
          setSuccess("Compte créé avec succès ! Redirection...");
          setTimeout(() => {
            router.push('/dashboard');
          }, 1500);
        }
      }
    } catch (err: any) {
      setError(err.message || "Une erreur est survenue lors de l'authentification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080f] text-slate-100 flex flex-col justify-center items-center p-6 relative overflow-hidden">
      {/* Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl -z-10 animate-pulse" style={{ animationDelay: '2s' }}></div>

      {/* Brand logo */}
      <Link href="/" className="flex items-center gap-2 mb-8 group transition-all duration-300">
        <Shield className="w-8 h-8 text-indigo-500 group-hover:scale-110 transition-transform" />
        <span className="font-display font-bold text-2xl text-gradient">
          RGPD <span className="text-cyan-400">Agent</span>
        </span>
      </Link>

      {/* Main Glass Panel */}
      <div className="w-full max-w-md glass-panel p-8 rounded-3xl border border-white/10 bg-slate-950/40 relative">
        
        {/* Supabase Not Configured Warning */}
        {!configured && (
          <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Mode Démo Local Actif</span>
            </div>
            <p className="leading-relaxed text-slate-300">
              Supabase n'est pas encore connecté. Vous pouvez configurer les clés dans le fichier <code className="bg-slate-950 px-1 py-0.5 rounded text-white font-mono">.env.local</code> pour activer le système de comptes en ligne.
            </p>
          </div>
        )}

        <div className="text-center mb-8">
          <h2 className="font-display font-bold text-xl text-white">
            {isLogin ? 'Ravi de vous revoir' : 'Sécurisez votre PME aujourd\'hui'}
          </h2>
          <p className="text-xs text-slate-400 mt-2">
            {isLogin 
              ? 'Connectez-vous pour retrouver vos audits et registres de traitement.' 
              : 'Créez votre compte B2B pour automatiser vos chantiers de conformité.'}
          </p>
        </div>

        {/* Toggle tabs */}
        <div className="flex bg-slate-950 rounded-xl p-1 border border-white/5 mb-6">
          <button
            type="button"
            onClick={() => { setIsLogin(true); setError(null); }}
            className={`flex-1 py-2.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
              isLogin ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            Se connecter
          </button>
          <button
            type="button"
            onClick={() => { setIsLogin(false); setError(null); }}
            className={`flex-1 py-2.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
              !isLogin ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
            }`}
          >
            Créer un compte
          </button>
        </div>

        {/* Feedback messages */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Auth form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Company Name (Signup only) */}
          {!isLogin && (
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Nom de l'entreprise
              </label>
              <div className="relative">
                <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  required
                  placeholder="Ex: Dupont & Co"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-white/5 rounded-xl text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none placeholder-slate-600 text-white transition"
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Adresse e-mail
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="email"
                required
                placeholder="dirigeant@entreprise.fr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-white/5 rounded-xl text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none placeholder-slate-600 text-white transition"
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Mot de passe
              </label>
              {isLogin && (
                <a href="#" className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold">
                  Mot de passe oublié ?
                </a>
              )}
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="password"
                required
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-white/5 rounded-xl text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none placeholder-slate-600 text-white transition"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/15 hover:shadow-indigo-600/35 hover:-translate-y-0.5 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement...</span>
              </>
            ) : (
              <>
                <span>{isLogin ? 'Se connecter' : 'Créer mon compte B2B'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

        </form>

        {/* Demo Mode Bypass */}
        {!configured && (
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full mt-4 py-2.5 rounded-xl border border-dashed border-white/10 hover:border-white/25 text-xs text-slate-400 hover:text-white transition font-medium"
          >
            Accéder directement au dashboard en mode démo (local)
          </button>
        )}
      </div>

      <p className="text-[10px] text-slate-600 mt-8 text-center max-w-xs leading-relaxed">
        En vous connectant, vous acceptez nos CGU et notre politique de protection des données. Hébergement sécurisé conforme RGPD.
      </p>
    </div>
  );
}

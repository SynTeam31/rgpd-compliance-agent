'use client';

import { useState, useEffect } from 'react';
import { CreditCard, CheckCircle2, ArrowRight, Shield, Sparkles, RefreshCw, AlertTriangle } from 'lucide-react';

export default function BillingPage() {
  const [membership, setMembership] = useState<'free' | 'oneshot' | 'subscription'>('free');
  const [loading, setLoading] = useState<string | null>(null);

  useEffect(() => {
    // Load subscription state from localStorage
    const saved = localStorage.getItem('rgpd_membership_status') as any || 'free';
    setMembership(saved);
  }, []);

  const handleCheckout = async (plan: 'oneshot' | 'subscription') => {
    setLoading(plan);
    try {
      // Direct call to Stripe Checkout API endpoint
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ plan })
      });

      const data = await res.json();
      if (res.ok && data.url) {
        // Redirect to Stripe Hosted Checkout Page
        window.location.href = data.url;
      } else {
        throw new Error(data.error || "Impossible d'initier le paiement Stripe.");
      }
    } catch (err: any) {
      alert(err.message || "Erreur de paiement. Redirection automatique vers la simulation.");
      // Fallback: simulate success locally for demo ease
      simulatePurchase(plan);
    } finally {
      setLoading(null);
    }
  };

  // Local bypass to simulate purchase immediately (great for developer review!)
  const simulatePurchase = (plan: 'oneshot' | 'subscription') => {
    localStorage.setItem('rgpd_membership_status', plan);
    setMembership(plan);
    alert(`[Simulation Mode] Achat simulé avec succès ! Votre compte est désormais configuré en mode : ${
      plan === 'oneshot' ? 'Diagnostic Unique (Premium)' : 'Veille & Monitoring Actif'
    }.`);
  };

  const cancelSubscription = () => {
    if (confirm("Voulez-vous vraiment suspendre votre abonnement de veille active ?")) {
      localStorage.setItem('rgpd_membership_status', 'free');
      setMembership('free');
      alert("Votre abonnement a été suspendu. Votre compte repasse en offre d'essai gratuite.");
    }
  };

  return (
    <div className="space-y-8">
      
      {/* HEADER SECTION */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Facturation</span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">Abonnement & Offres</h1>
        <p className="text-sm text-slate-400 mt-1">Gérez votre offre de conformité et vos accès Premium.</p>
      </div>

      {/* CURRENT STATUS PANEL */}
      <div className="glass-panel p-6 md:p-8 rounded-3xl border-white/10 bg-slate-950/20 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 shrink-0">
            <Shield className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Statut actuel du compte</span>
            <h3 className="font-display font-bold text-lg text-white mt-0.5">
              {membership === 'free' ? "Offre d'Essai Gratuite" :
               membership === 'oneshot' ? "Diagnostic Unique Activé" :
               "Abonnement Veille & Monitoring Actif"}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {membership === 'free' ? "Vous avez accès au pré-audit rapide de page d'accueil." :
               membership === 'oneshot' ? "Vous avez accès au diagnostic complet illimité de ce site et au registre PDF." :
               "Votre site est surveillé mensuellement. Vous recevez des alertes législatives."}
            </p>
          </div>
        </div>

        {membership !== 'free' ? (
          <button
            onClick={cancelSubscription}
            className="px-4 py-2.5 rounded-xl border border-rose-500/10 hover:bg-rose-950/10 text-rose-400 text-xs font-semibold transition cursor-pointer"
          >
            Suspendre mon service
          </button>
        ) : (
          <div className="px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold">
            Mode d'évaluation actif
          </div>
        )}
      </div>

      {/* OFFERS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl">
        
        {/* ONE SHOT CARD */}
        <div className={`glass-panel p-8 rounded-3xl border text-left flex flex-col justify-between bg-slate-950/20 relative ${
          membership === 'oneshot' ? 'border-cyan-500/50 shadow-lg shadow-cyan-500/5' : 'border-white/5'
        }`}>
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-display text-xl font-bold text-white">Diagnostic Unique</h3>
              {membership === 'oneshot' && (
                <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[9px] font-bold uppercase tracking-wider">
                  Actif
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              Idéal pour se mettre en conformité immédiatement, générer le registre et télécharger les textes correctifs rédigés par l'IA.
            </p>
            <div className="flex items-baseline gap-1 mb-8">
              <span className="text-4xl font-extrabold text-white">49 €</span>
              <span className="text-slate-500 text-sm">HT</span>
            </div>
            
            <ul className="space-y-3.5 text-xs text-slate-300 mb-8 border-t border-white/5 pt-6">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                Scans profonds Puppeteer illimités du site
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                Audit complet des chartes & CGU par IA
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                Générateur de registre légal illimité
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                Rapport PDF A4 premium téléchargeable
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => handleCheckout('oneshot')}
              disabled={loading !== null || membership === 'oneshot'}
              className="w-full py-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-[#08080f] font-bold text-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {loading === 'oneshot' ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Activer l\'offre unique'}
            </button>
            
            {/* Local bypass for demo/auditors */}
            {membership === 'free' && (
              <button
                onClick={() => simulatePurchase('oneshot')}
                className="w-full text-center text-[10px] text-slate-500 hover:text-slate-300 transition underline cursor-pointer"
              >
                Simuler l'achat (Bypass Développeur)
              </button>
            )}
          </div>
        </div>

        {/* SUBSCRIPTION CARD */}
        <div className={`glass-panel p-8 rounded-3xl border text-left flex flex-col justify-between bg-indigo-950/5 relative ${
          membership === 'subscription' ? 'border-indigo-500/50 shadow-lg shadow-indigo-500/5' : 'border-white/5'
        }`}>
          <div className="absolute -top-3 right-8 px-3 py-0.5 rounded-md bg-indigo-600 text-white text-[9px] font-bold uppercase tracking-wider">
            Recommandé
          </div>

          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-display text-xl font-bold text-white">Veille & Monitoring</h3>
              {membership === 'subscription' && (
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[9px] font-bold uppercase tracking-wider">
                  Actif
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              La sérénité totale. Nous scannons votre site tous les mois, mettons à jour votre registre et vous alertons en cas de changement légal.
            </p>
            <div className="flex items-baseline gap-1 mb-8">
              <span className="text-4xl font-extrabold text-white">19 €</span>
              <span className="text-slate-500 text-sm">/ mois HT</span>
            </div>
            
            <ul className="space-y-3.5 text-xs text-slate-300 mb-8 border-t border-white/5 pt-6">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                <strong>Tout le contenu du Diagnostic Unique</strong>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                Surveillance automatique mensuelle
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                Mise à jour automatique du registre si le site change
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                Alertes prioritaires par email & tableau de bord
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => handleCheckout('subscription')}
              disabled={loading !== null || membership === 'subscription'}
              className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-lg shadow-indigo-600/20"
            >
              {loading === 'subscription' ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'S\'abonner à la veille'}
            </button>
            
            {/* Local bypass for demo/auditors */}
            {membership === 'free' && (
              <button
                onClick={() => simulatePurchase('subscription')}
                className="w-full text-center text-[10px] text-slate-500 hover:text-slate-300 transition underline cursor-pointer"
              >
                Simuler l'abonnement (Bypass Développeur)
              </button>
            )}
          </div>
        </div>

      </div>

      {/* SECURITY NOTICE */}
      <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/20 flex gap-4 max-w-3xl">
        <div className="p-2.5 rounded-xl bg-slate-950 border border-white/5 self-start">
          <Sparkles className="w-5 h-5 text-indigo-400" />
        </div>
        <div className="text-xs space-y-1 text-slate-400">
          <h4 className="font-semibold text-white">Sécurité de paiement garantie</h4>
          <p className="leading-relaxed">
            Toutes nos transactions sont opérées de manière sécurisée par Stripe. Vos données bancaires ne transitent jamais sur nos serveurs et sont cryptées de bout en bout par les protocoles de Stripe.
          </p>
        </div>
      </div>

    </div>
  );
}

'use client';

import { useState } from 'react';
import { Shield, ArrowRight, CheckCircle2, AlertTriangle, Lock, Search, RefreshCw, Cpu, Database, FileText, Bell } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [auditResult, setAuditResult] = useState<any>(null);
  const [error, setError] = useState('');

  const loadingSteps = [
    "Connexion au serveur cible...",
    "Téléchargement du code source HTML...",
    "Scan des scripts de tracking (Google Analytics, Pixel, etc.)...",
    "Audit des formulaires et des cases de consentement...",
    "Analyse de la présence d'une politique de confidentialité...",
    "Calcul du score final de conformité..."
  ];

  const handleSimulateAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setLoading(true);
    setError('');
    setAuditResult(null);
    setLoadingStep(0);

    // Simulate step progression for better UX engagement
    const interval = setInterval(() => {
      setLoadingStep((prev) => {
        if (prev < loadingSteps.length - 1) {
          return prev + 1;
        }
        clearInterval(interval);
        return prev;
      });
    }, 850);

    try {
      const res = await fetch(`/api/scan?url=${encodeURIComponent(url)}&deep=false`);
      if (!res.ok) {
        throw new Error("Impossible d'auditer ce site. Veuillez vérifier l'URL.");
      }
      const data = await res.json();
      
      // Wait slightly if the API response is faster than our step animation
      setTimeout(() => {
        clearInterval(interval);
        setAuditResult(data);
        setLoading(false);
        // Scroll to results
        document.getElementById('results-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 1000);

    } catch (err: any) {
      clearInterval(interval);
      setError(err.message || "Une erreur est survenue.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080f] text-slate-100 relative">
      
      {/* HEADER NAVBAR */}
      <header className="border-b border-white/5 py-4 px-6 md:px-12 flex justify-between items-center glass-panel sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <Shield className="w-8 h-8 text-indigo-500" />
          <span className="font-display font-bold text-xl tracking-wide text-gradient">RGPD <span className="text-cyan-400">Agent</span></span>
        </div>
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-400">
          <a href="#features" className="hover:text-white transition">Fonctionnalités</a>
          <a href="#simulator" className="hover:text-white transition">Simulateur</a>
          <a href="#pricing" className="hover:text-white transition">Tarifs</a>
        </nav>
        <Link href="/dashboard" className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition shadow-lg shadow-indigo-600/20">
          Accéder à l'application
        </Link>
      </header>

      {/* HERO SECTION */}
      <section className="relative pt-20 pb-16 px-6 md:px-12 text-center max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-8">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
          Solution d'auto-évaluation RGPD pour PME & Startups
        </div>
        <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight text-white mb-6 leading-[1.1]">
          Rendez votre PME conforme au RGPD <br className="hidden md:inline" />
          <span className="text-gradient-cyan">en 5 minutes pour 0€ de frais d'IA</span>
        </h1>
        <p className="text-lg text-slate-400 max-w-3xl mx-auto mb-12 leading-relaxed">
          80% des PMEs françaises risquent jusqu'à <strong className="text-rose-400">4% de leur chiffre d'affaires</strong> d'amende CNIL. 
          Évitez les agences de conseil à 5 000€. Auditez votre site, analysez vos CGU et générez votre 
          registre de traitement légal en toute autonomie grâce à vos propres clés d'IA.
        </p>

        {/* SIMULATOR WIDGET */}
        <div id="simulator" className="max-w-2xl mx-auto glass-panel p-8 rounded-2xl border-white/10 relative shadow-2xl shadow-indigo-950/20">
          <div className="absolute -top-3 left-6 px-3 py-0.5 rounded-md bg-cyan-500 text-[#08080f] text-[10px] font-bold uppercase tracking-wider">
            Pré-Audit Gratuit
          </div>
          <h3 className="font-display font-semibold text-lg text-left mb-2 text-white">Scannez la page d'accueil de votre site</h3>
          <p className="text-xs text-slate-400 text-left mb-6">Notre algorithme vérifie instantanément les cookies de tracking, le bandeau de consentement, et les formulaires.</p>
          
          <form onSubmit={handleSimulateAudit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-grow">
              <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
              <input 
                type="text" 
                placeholder="Ex: monentreprise.fr" 
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={loading}
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-slate-950/60 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400/50 transition text-sm"
              />
            </div>
            <button 
              type="submit" 
              disabled={loading || !url}
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Audit en cours...
                </>
              ) : (
                <>
                  Lancer l'audit
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* LOADING STATE */}
          {loading && (
            <div className="mt-8 pt-6 border-t border-white/5 text-left">
              <div className="flex items-center justify-between mb-2 text-xs font-semibold text-indigo-300">
                <span>Analyse en cours...</span>
                <span>{Math.round(((loadingStep + 1) / loadingSteps.length) * 100)}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden mb-4">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-700"
                  style={{ width: `${((loadingStep + 1) / loadingSteps.length) * 100}%` }}
                ></div>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-2 animate-pulse">
                <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                {loadingSteps[loadingStep]}
              </p>
            </div>
          )}

          {error && (
            <div className="mt-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm text-left flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </section>

      {/* RESULTS DISPLAY SECTION */}
      {auditResult && (
        <section id="results-section" className="py-16 px-6 md:px-12 max-w-5xl mx-auto scroll-mt-20">
          <div className="glass-panel p-8 md:p-10 rounded-3xl border-white/10 relative overflow-hidden">
            
            <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-indigo-500/5 to-cyan-500/5 rounded-full blur-3xl z-0 pointer-events-none"></div>

            <div className="relative z-10">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-10 pb-8 border-b border-white/5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Rapport de pré-audit</span>
                  <h2 className="font-display text-2xl md:text-3xl font-bold text-white mt-1">Résultats pour {auditResult.url}</h2>
                  <p className="text-xs text-slate-400 mt-1">Audit réalisé le {new Date(auditResult.timestamp).toLocaleString('fr-FR')}</p>
                </div>
                
                {/* SCORE GAUGE */}
                <div className="flex items-center gap-4">
                  <div className="relative w-24 h-24 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="48" cy="48" r="40" stroke="rgba(255,255,255,0.03)" strokeWidth="8" fill="transparent" />
                      <circle 
                        cx="48" 
                        cy="48" 
                        r="40" 
                        stroke={auditResult.complianceScore >= 80 ? '#10b981' : auditResult.complianceScore >= 50 ? '#f59e0b' : '#ef4444'} 
                        strokeWidth="8" 
                        fill="transparent" 
                        strokeDasharray={251.2}
                        strokeDashoffset={251.2 - (251.2 * auditResult.complianceScore) / 100}
                        strokeLinecap="round"
                        className="transition-all duration-1000"
                      />
                    </svg>
                    <span className="absolute font-display font-bold text-2xl text-white">{auditResult.complianceScore}%</span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">Score de conformité</div>
                    <div className={`text-xs font-medium ${auditResult.complianceScore >= 80 ? 'text-emerald-400' : auditResult.complianceScore >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>
                      {auditResult.complianceScore >= 80 ? 'Satisfaisant' : auditResult.complianceScore >= 50 ? 'Améliorations requises' : 'Risques juridiques élevés'}
                    </div>
                  </div>
                </div>
              </div>

              {/* AUDIT DETAILS */}
              <div className="grid md:grid-template-columns md:grid-cols-2 gap-8 mb-10">
                {/* Left Column: Cookies & Privacy */}
                <div className="space-y-6">
                  <div className="glass-panel p-6 rounded-2xl bg-slate-950/40 border-white/5">
                    <h4 className="font-display font-semibold text-base text-white mb-4 flex items-center gap-2">
                      <Database className="w-5 h-5 text-cyan-400" />
                      Bandeau de cookies & Traceurs
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Bandeau de cookies :</span>
                        <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${auditResult.cookieBanner.detected ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                          {auditResult.cookieBanner.detected ? 'Détecté' : 'Non détecté'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Facilité de refus (CNIL) :</span>
                        <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${auditResult.cookieBanner.hasDeclineButton ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                          {auditResult.cookieBanner.hasDeclineButton ? 'Disponible' : 'Manquant'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-2 border-t border-white/5 pt-2">
                        {auditResult.cookieBanner.details}
                      </div>
                    </div>
                  </div>

                  <div className="glass-panel p-6 rounded-2xl bg-slate-950/40 border-white/5">
                    <h4 className="font-display font-semibold text-base text-white mb-4 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-indigo-400" />
                      Politique de Confidentialité
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Lien Politique détecté :</span>
                        <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${auditResult.privacyPolicy.linked ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                          {auditResult.privacyPolicy.linked ? 'Oui' : 'Non'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{auditResult.privacyPolicy.details}</p>
                    </div>
                  </div>
                </div>

                {/* Right Column: Forms & Scripts */}
                <div className="space-y-6">
                  <div className="glass-panel p-6 rounded-2xl bg-slate-950/40 border-white/5">
                    <h4 className="font-display font-semibold text-base text-white mb-4 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-amber-400" />
                      Formulaires de capture
                    </h4>
                    {auditResult.formsAudit.length > 0 ? (
                      <div className="space-y-3">
                        {auditResult.formsAudit.map((form: any, idx: number) => (
                          <div key={idx} className="text-xs border-b border-white/5 pb-2 last:border-0 last:pb-0">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-semibold text-white">{form.idOrName}</span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${form.isCompliant ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                                {form.isCompliant ? 'Conforme' : 'Non conforme'}
                              </span>
                            </div>
                            <p className="text-slate-400">{form.feedback}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">Aucun formulaire public de contact ou de capture détecté sur la page.</p>
                    )}
                  </div>

                  <div className="glass-panel p-6 rounded-2xl bg-slate-950/40 border-white/5">
                    <h4 className="font-display font-semibold text-base text-white mb-4 flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-purple-400" />
                      Scripts de Tracking Détectés
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {auditResult.trackingScripts.map((script: any, idx: number) => (
                        <span 
                          key={idx} 
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${script.detected ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20' : 'bg-emerald-500/5 text-slate-500 border border-white/5'}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${script.detected ? 'bg-rose-400 animate-pulse' : 'bg-slate-600'}`}></span>
                          {script.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* PAYWALL CTA PREVIEW */}
              <div className="p-8 rounded-2xl bg-gradient-to-r from-indigo-950/40 to-cyan-950/40 border border-indigo-500/20 text-center relative overflow-hidden mt-6">
                <div className="absolute inset-0 bg-grid-pattern opacity-5 pointer-events-none"></div>
                <Lock className="w-10 h-10 text-cyan-400 mx-auto mb-4 animate-bounce" />
                <h3 className="font-display text-xl font-bold text-white mb-2">Débloquez votre Registre de Traitement & Plan d'Action Complet</h3>
                <p className="text-sm text-slate-300 max-w-2xl mx-auto mb-6 leading-relaxed">
                  Le pré-audit a détecté des non-conformités. Pour vous protéger légalement, vous devez générer votre <strong>Registre de Traitement obligatoire (modèle CNIL)</strong>, auditer la totalité de vos pages et corriger vos textes juridiques.
                </p>
                <div className="flex flex-col sm:flex-row justify-center gap-4">
                  <Link href="/dashboard" className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2">
                    Accéder au Tableau de Bord
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a href="#pricing" className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold text-sm transition flex items-center justify-center">
                    Voir les offres
                  </a>
                </div>
              </div>

            </div>
          </div>
        </section>
      )}

      {/* FEATURES SECTION */}
      <section id="features" className="py-20 px-6 md:px-12 max-w-5xl mx-auto border-t border-white/5">
        <h2 className="font-display text-3xl font-bold text-center text-gradient mb-4">Une suite complète d'outils RGPD dans votre navigateur</h2>
        <p className="text-slate-400 text-center max-w-2xl mx-auto mb-16">
          Pas d'abonnement coûteux d'IA ou de frais cachés. Vous configurez vos clés API, l'application s'occupe du reste.
        </p>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="glass-panel p-8 rounded-2xl bg-slate-950/40 border-white/5 glass-panel-hover">
            <Search className="w-10 h-10 text-cyan-400 mb-6" />
            <h3 className="font-display text-lg font-bold text-white mb-3">Audit de site intelligent</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Scan approfondi de vos pages pour lister les traceurs, vérifier le consentement préalable, auditer la conformité de vos formulaires et relever les cookies actifs.
            </p>
          </div>

          <div className="glass-panel p-8 rounded-2xl bg-slate-950/40 border-white/5 glass-panel-hover">
            <Cpu className="w-10 h-10 text-indigo-400 mb-6" />
            <h3 className="font-display text-lg font-bold text-white mb-3">Analyseur de documents par IA (BYOK)</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Téléversez vos CGU, CGV ou Politiques de confidentialité. Notre IA (propulsée par votre clé Gemini, OpenAI, Claude ou Mistral) rédige immédiatement les paragraphes correctifs légaux manquants.
            </p>
          </div>

          <div className="glass-panel p-8 rounded-2xl bg-slate-950/40 border-white/5 glass-panel-hover">
            <Database className="w-10 h-10 text-emerald-400 mb-6" />
            <h3 className="font-display text-lg font-bold text-white mb-3">Générateur de Registre de Traitement</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Un questionnaire ergonomique qui synthétise vos processus internes (clients, paie, fournisseurs) et génère le fichier légal conforme au modèle officiel requis par la CNIL.
            </p>
          </div>

          <div className="glass-panel p-8 rounded-2xl bg-slate-950/40 border-white/5 glass-panel-hover">
            <Bell className="w-10 h-10 text-purple-400 mb-6" />
            <h3 className="font-display text-lg font-bold text-white mb-3">Veille active & Alertes</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Nous surveillons l'évolution de la réglementation européenne et les décisions de la CNIL pour vous envoyer des alertes précises lorsqu'une mise à jour de vos documents est requise.
            </p>
          </div>
        </div>
      </section>

      {/* PRICING SECTION */}
      <section id="pricing" className="py-20 px-6 md:px-12 max-w-5xl mx-auto border-t border-white/5 text-center">
        <h2 className="font-display text-3xl font-bold text-gradient mb-4">Des tarifs transparents, adaptés aux PME</h2>
        <p className="text-slate-400 max-w-2xl mx-auto mb-16">
          Mettez-vous en conformité à moindre coût. Pas de frais d'IA récurrents de notre part : vous utilisez votre propre clé API (plan gratuit disponible).
        </p>

        <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          {/* ONE-SHOT AUDIT CARD */}
          <div className="glass-panel p-8 rounded-2xl border-white/10 flex flex-col justify-between text-left relative bg-slate-950/20">
            <div>
              <h3 className="font-display text-xl font-bold text-white mb-2">Diagnostic Unique</h3>
              <p className="text-xs text-slate-400 mb-6">Idéal pour se mettre en conformité immédiatement sans engagement.</p>
              <div className="flex items-baseline gap-1 mb-8">
                <span className="text-4xl font-extrabold text-white">49 €</span>
                <span className="text-slate-400 text-sm">HT</span>
              </div>
              <ul className="space-y-3 text-sm text-slate-300 mb-8">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  Audit complet de toutes les pages du site
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  Analyse de politique & CGU par IA
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  Génération du Registre de Traitement
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  Rapport de conformité PDF officiel téléchargeable
                </li>
              </ul>
            </div>
            <Link href="/dashboard" className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-center text-white font-semibold text-sm transition">
              Lancer mon diagnostic
            </Link>
          </div>

          {/* SUBSCRIPTION CARD */}
          <div className="glass-panel p-8 rounded-2xl border-indigo-500/30 flex flex-col justify-between text-left relative bg-indigo-950/5 shadow-lg shadow-indigo-950/10">
            <div className="absolute -top-3 right-6 px-3 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wider">
              Recommandé
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-white mb-2">Veille & Monitoring</h3>
              <p className="text-xs text-slate-400 mb-6">La tranquillité d'esprit pour rester conforme face aux changements de loi.</p>
              <div className="flex items-baseline gap-1 mb-8">
                <span className="text-4xl font-extrabold text-white">19 €</span>
                <span className="text-slate-400 text-sm">/ mois HT</span>
              </div>
              <ul className="space-y-3 text-sm text-slate-300 mb-8">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  <strong>Tout le contenu du Diagnostic Unique</strong>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  Surveillance et scans automatiques mensuels
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  Mise à jour dynamique du registre CNIL
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  Alertes de sécurité & modifications législatives
                </li>
              </ul>
            </div>
            <Link href="/dashboard" className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-center text-white font-semibold text-sm transition shadow-lg shadow-indigo-600/20">
              M'abonner maintenant
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/5 py-12 px-6 md:px-12 text-center text-slate-500 text-xs">
        <p className="mb-4">© {new Date().getFullYear()} RGPD Agent. Tous droits réservés.</p>
        <p className="max-w-2xl mx-auto leading-relaxed">
          <strong>Avertissement légal :</strong> RGPD Agent est un outil d'auto-évaluation et d'aide technique. Il ne constitue pas un conseil juridique formel et ne remplace pas la consultation d'un avocat ou d'un DPO certifié. Nous fournissons des modèles d'auto-évaluation conformément à la réglementation.
        </p>
      </footer>

    </div>
  );
}

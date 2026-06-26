'use client';

import { useState, useEffect } from 'react';
import { Search, FileText, AlertTriangle, CheckCircle2, RefreshCw, Download, Copy, Lock, Cpu, Database, ClipboardCheck, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function AuditPage() {
  const [activeTab, setActiveTab] = useState<'site' | 'doc'>('site');
  
  // Website Audit States
  const [siteUrl, setSiteUrl] = useState('');
  const [siteLoading, setSiteLoading] = useState(false);
  const [siteReport, setSiteReport] = useState<any>(null);
  const [siteError, setSiteError] = useState('');

  // AI Document Audit States
  const [docText, setDocText] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docReport, setDocReport] = useState<any>(null);
  const [docError, setDocError] = useState('');
  const [aiConfigured, setAiConfigured] = useState(false);

  // General States
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);

  // Load last audited site or settings on mount
  useEffect(() => {
    // Check if AI keys are configured
    const provider = localStorage.getItem('rgpd_ai_provider');
    const key = localStorage.getItem(`rgpd_api_key_${provider}`);
    setAiConfigured(!!(provider && (key || provider === 'custom')));

    // Try to load previous audit from localStorage
    const savedReport = localStorage.getItem('rgpd_last_site_report');
    if (savedReport) {
      try {
        const parsed = JSON.parse(savedReport);
        setSiteReport(parsed);
        setSiteUrl(parsed.url.replace(/^https?:\/\//i, ''));
      } catch (e) {}
    }

    // Try to load previous doc audit
    const savedDoc = localStorage.getItem('rgpd_last_doc_report');
    if (savedDoc) {
      try {
        setDocReport(JSON.parse(savedDoc));
      } catch (e) {}
    }

    // Load fresh reports from Supabase if authenticated
    const loadCloudData = async () => {
      if (!isSupabaseConfigured()) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      try {
        const { data: dbAudits } = await supabase
          .from('audits')
          .select('report_data, compliance_score')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false });

        if (dbAudits && dbAudits.length > 0) {
          const siteAudit = dbAudits.find(a => a.report_data && 'cookieBanner' in a.report_data);
          const docAudit = dbAudits.find(a => a.report_data && 'missingClauses' in a.report_data);

          if (siteAudit) {
            setSiteReport(siteAudit.report_data);
            setSiteUrl(siteAudit.report_data.url.replace(/^https?:\/\//i, ''));
            localStorage.setItem('rgpd_last_site_report', JSON.stringify(siteAudit.report_data));
          }
          if (docAudit) {
            setDocReport(docAudit.report_data);
            localStorage.setItem('rgpd_last_doc_report', JSON.stringify(docAudit.report_data));
          }
        }
      } catch (err) {
        console.error("Erreur lors du chargement des audits depuis Supabase:", err);
      }
    };

    loadCloudData();
  }, []);

  // Run website audit
  const handleSiteAudit = async (e: React.FormEvent, deep = false) => {
    e.preventDefault();
    if (!siteUrl) return;

    setSiteLoading(true);
    setSiteError('');

    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: siteUrl,
          deep: deep
        })
      });

      if (!res.ok) {
        throw new Error("L'audit de site a échoué. Veuillez vérifier l'URL.");
      }

      const data = await res.json();
      setSiteReport(data);
      localStorage.setItem('rgpd_last_site_report', JSON.stringify(data));

      // Save to Supabase if authenticated
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          await supabase.from('audits').insert({
            user_id: session.user.id,
            url: data.url || siteUrl,
            compliance_score: data.complianceScore,
            report_data: data
          });
        }
      }

    } catch (err: any) {
      setSiteError(err.message || "Une erreur est survenue.");
    } finally {
      setSiteLoading(false);
    }
  };

  // Run AI legal text audit
  const handleDocAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docText) return;

    setDocLoading(true);
    setDocError('');

    const provider = localStorage.getItem('rgpd_ai_provider') || 'gemini';
    const apiKey = localStorage.getItem(`rgpd_api_key_${provider}`) || '';
    const customUrl = localStorage.getItem('rgpd_custom_url') || undefined;
    const customModel = localStorage.getItem('rgpd_custom_model') || undefined;

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: docText,
          provider,
          apiKey,
          customUrl,
          model: provider === 'custom' ? customModel : undefined
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "L'analyse a échoué. Vérifiez vos clés API dans les réglages.");
      }

      const data = await res.json();
      setDocReport(data);
      localStorage.setItem('rgpd_last_doc_report', JSON.stringify(data));

      // Save to Supabase if authenticated
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          await supabase.from('audits').insert({
            user_id: session.user.id,
            url: 'Analyse Documentaire',
            compliance_score: data.complianceScore,
            report_data: data
          });
        }
      }

    } catch (err: any) {
      setDocError(err.message || "Une erreur est survenue lors de l'analyse.");
    } finally {
      setDocLoading(false);
    }
  };

  // Copy remediation code to clipboard
  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Download complete PDF report
  const downloadPDFReport = async () => {
    if (!siteReport && !docReport) return;
    setPdfGenerating(true);

    try {
      const res = await fetch('/api/pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyName: localStorage.getItem('rgpd_company_name') || 'Mon Entreprise PME',
          websiteUrl: siteReport?.url || siteUrl || 'https://monentreprise.fr',
          auditReport: siteReport,
          documentAudit: docReport,
          registerData: (() => {
            const savedReg = localStorage.getItem('rgpd_register_data');
            return savedReg ? JSON.parse(savedReg) : undefined;
          })()
        })
      });

      if (!res.ok) throw new Error("Erreur de génération PDF.");

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `rapport-conformite-rgpd.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (err) {
      console.error(err);
      alert("Une erreur est survenue lors du téléchargement du PDF.");
    } finally {
      setPdfGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* HEADER SECTION WITH PDF DOWNLOAD */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Diagnostic</span>
          <h1 className="font-display text-3xl font-bold text-white mt-1">Audit & Conformité</h1>
          <p className="text-sm text-slate-400 mt-1">Gérez vos analyses de site web et de textes juridiques pour identifier les failles RGPD.</p>
        </div>

        {(siteReport || docReport) && (
          <button
            onClick={downloadPDFReport}
            disabled={pdfGenerating}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/20 disabled:opacity-50"
          >
            {pdfGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Génération...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Télécharger le Rapport PDF
              </>
            )}
          </button>
        )}
      </div>

      {/* TABS SELECTOR */}
      <div className="flex border-b border-white/5 gap-6">
        <button
          onClick={() => setActiveTab('site')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'site' 
              ? 'border-cyan-400 text-cyan-400' 
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Audit de site (Traceurs & Formulaires)
        </button>
        <button
          onClick={() => setActiveTab('doc')}
          className={`pb-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'doc' 
              ? 'border-indigo-400 text-indigo-400' 
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Audit Documentaire par IA
        </button>
      </div>

      {/* TAB CONTENT: WEBSITE AUDIT */}
      {activeTab === 'site' && (
        <div className="space-y-6 animate-fade-in">
          <div className="glass-panel p-6 rounded-3xl border-white/10 bg-slate-950/20">
            <h3 className="font-display font-semibold text-lg text-white mb-4">Lancer un nouvel audit de site</h3>
            
            <form onSubmit={(e) => handleSiteAudit(e, false)} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
              <input
                type="text"
                placeholder="Ex: monentreprise.fr"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                disabled={siteLoading}
                className="flex-grow px-4 py-3 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-600 text-sm focus:outline-none focus:border-cyan-400/50 transition"
              />
              <div className="flex gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={siteLoading || !siteUrl}
                  className="px-5 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-[#08080f] font-bold text-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {siteLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Audit Rapide'}
                </button>
                <button
                  type="button"
                  onClick={(e) => handleSiteAudit(e, true)}
                  disabled={siteLoading || !siteUrl}
                  className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-lg shadow-indigo-600/10"
                >
                  {siteLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Scan Profond (Puppeteer)'}
                </button>
              </div>
            </form>

            {siteError && (
              <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm flex items-start gap-3 max-w-2xl">
                <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
                <span>{siteError}</span>
              </div>
            )}
          </div>

          {/* SITE REPORT DISPLAY */}
          {siteReport && (
            <div className="grid md:grid-cols-3 gap-6">
              
              {/* Score card */}
              <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 text-center flex flex-col justify-center items-center">
                <div className="relative w-28 h-28 flex items-center justify-center mb-4">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="56" cy="56" r="48" stroke="rgba(255,255,255,0.02)" strokeWidth="8" fill="transparent" />
                    <circle 
                      cx="56" 
                      cy="56" 
                      r="48" 
                      stroke={siteReport.complianceScore >= 80 ? '#10b981' : siteReport.complianceScore >= 50 ? '#f59e0b' : '#ef4444'} 
                      strokeWidth="8" 
                      fill="transparent" 
                      strokeDasharray={301.6}
                      strokeDashoffset={301.6 - (301.6 * siteReport.complianceScore) / 100}
                      strokeLinecap="round"
                      className="transition-all duration-1000"
                    />
                  </svg>
                  <span className="absolute font-display font-bold text-3xl text-white">{siteReport.complianceScore}%</span>
                </div>
                <h4 className="font-display font-semibold text-white">Score Technique</h4>
                <p className="text-xs text-slate-400 mt-2">Mise à jour : {new Date(siteReport.timestamp).toLocaleDateString('fr-FR')}</p>
                <span className={`mt-3 px-3 py-1 rounded-full text-xs font-semibold ${
                  siteReport.complianceScore >= 80 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                  siteReport.complianceScore >= 50 ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                  'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                }`}>
                  {siteReport.isDeepAudit ? 'Scan Profond' : 'Scan Rapide'}
                </span>
              </div>

              {/* Cookies & trackers details */}
              <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 md:col-span-2 space-y-4">
                <h4 className="font-display font-semibold text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-cyan-400" />
                  Bandeau cookies & traceurs
                </h4>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="text-slate-400">Bandeau de consentement :</span>
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${siteReport.cookieBanner.detected ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                      {siteReport.cookieBanner.detected ? 'Détecté' : 'Manquant'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="text-slate-400">Bouton de refus CNIL :</span>
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${siteReport.cookieBanner.hasDeclineButton ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                      {siteReport.cookieBanner.hasDeclineButton ? 'Disponible' : 'Manquant'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Lien Politique de Confidentialité :</span>
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${siteReport.privacyPolicy.linked ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                      {siteReport.privacyPolicy.linked ? 'Oui' : 'Non'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 bg-slate-950 p-3 rounded-lg mt-2 leading-relaxed">
                    {siteReport.cookieBanner.details}
                  </p>
                </div>
              </div>

              {/* Form Audit Details */}
              <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 md:col-span-3">
                <h4 className="font-display font-semibold text-white mb-4">Audit des Formulaires de capture</h4>
                {siteReport.formsAudit.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-4">
                    {siteReport.formsAudit.map((form: any, idx: number) => (
                      <div key={idx} className="p-4 rounded-xl border border-white/5 bg-slate-950/50">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-semibold text-sm text-white">{form.idOrName}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${form.isCompliant ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                            {form.isCompliant ? 'Conforme' : 'Non conforme'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mb-3">{form.feedback}</p>
                        <div className="flex gap-4 text-[10px] text-slate-500">
                          <span>Case à cocher : {form.hasConsentCheckbox ? '✔️' : '❌'}</span>
                          <span>Lien Charte : {form.hasPrivacyPolicyLink ? '✔️' : '❌'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">Aucun formulaire de capture de données détecté sur la page d'accueil.</p>
                )}
              </div>

              {/* Cookies set details (Deep Audit only) */}
              {siteReport.isDeepAudit && (
                <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 md:col-span-3">
                  <h4 className="font-display font-semibold text-white mb-4">Cookies actifs détectés lors de la session</h4>
                  {siteReport.cookiesSet.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-slate-400">
                            <th className="pb-2">Nom</th>
                            <th className="pb-2">Domaine</th>
                            <th className="pb-2">Catégorie</th>
                            <th className="pb-2">HttpOnly</th>
                            <th className="pb-2">Sécurisé</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {siteReport.cookiesSet.map((cookie: any, idx: number) => (
                            <tr key={idx} className="text-slate-300">
                              <td className="py-2.5 font-mono">{cookie.name}</td>
                              <td className="py-2.5">{cookie.domain}</td>
                              <td className="py-2.5">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  cookie.category === 'essential' ? 'bg-emerald-500/10 text-emerald-400' :
                                  cookie.category === 'analytics' ? 'bg-cyan-500/10 text-cyan-400' :
                                  cookie.category === 'marketing' ? 'bg-rose-500/10 text-rose-400' :
                                  'bg-slate-500/10 text-slate-400'
                                }`}>
                                  {cookie.category}
                                </span>
                              </td>
                              <td className="py-2.5">{cookie.httpOnly ? 'Oui' : 'Non'}</td>
                              <td className="py-2.5">{cookie.secure ? 'Oui' : 'Non'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">Aucun cookie déposé lors du chargement initial de la page.</p>
                  )}
                </div>
              )}

            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: AI DOCUMENT AUDIT */}
      {activeTab === 'doc' && (
        <div className="space-y-6 animate-fade-in">
          
          {!aiConfigured ? (
            <div className="glass-panel p-8 rounded-3xl border-amber-500/20 bg-amber-950/5 text-center max-w-xl mx-auto">
              <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-4" />
              <h3 className="font-display font-semibold text-white text-base">Clé API d'IA manquante</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Pour exécuter l'analyse de vos documents juridiques par IA à coût zéro, vous devez renseigner une clé API (comme la clé Google Gemini gratuite).
              </p>
              <Link href="/dashboard/settings" className="mt-4 inline-flex items-center gap-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition">
                Configurer mes clés API
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="glass-panel p-6 rounded-3xl border-white/10 bg-slate-950/20">
                <h3 className="font-display font-semibold text-lg text-white mb-2">Analyser votre Politique de Confidentialité ou CGU</h3>
                <p className="text-xs text-slate-400 mb-4">Collez le texte complet du document ci-dessous. Notre IA va l'auditer selon les 8 clauses obligatoires requises par la CNIL et rédigera les paragraphes manquants.</p>
                
                <form onSubmit={handleDocAudit} className="space-y-4">
                  <textarea
                    rows={12}
                    placeholder="Collez le texte complet de votre politique de confidentialité ou CGU ici..."
                    value={docText}
                    onChange={(e) => setDocText(e.target.value)}
                    disabled={docLoading}
                    className="w-full p-4 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-500/50 transition resize-y font-sans"
                  />
                  
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500">Longueur : {docText.length} caractères</span>
                    <button
                      type="submit"
                      disabled={docLoading || !docText}
                      className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                    >
                      {docLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Analyse juridique en cours...
                        </>
                      ) : (
                        <>
                          <Cpu className="w-4 h-4 text-indigo-400" />
                          Lancer l'analyse par IA
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {docError && (
                  <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
                    <span>{docError}</span>
                  </div>
                )}
              </div>

              {/* AI REPORT DISPLAY */}
              {docReport && (
                <div className="grid md:grid-cols-3 gap-6">
                  
                  {/* Score Card */}
                  <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 text-center flex flex-col justify-center items-center">
                    <div className="relative w-28 h-28 flex items-center justify-center mb-4">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="56" cy="56" r="48" stroke="rgba(255,255,255,0.02)" strokeWidth="8" fill="transparent" />
                        <circle 
                          cx="56" 
                          cy="56" 
                          r="48" 
                          stroke={docReport.complianceScore >= 80 ? '#10b981' : docReport.complianceScore >= 50 ? '#f59e0b' : '#ef4444'} 
                          strokeWidth="8" 
                          fill="transparent" 
                          strokeDasharray={301.6}
                          strokeDashoffset={301.6 - (301.6 * docReport.complianceScore) / 100}
                          strokeLinecap="round"
                          className="transition-all duration-1000"
                        />
                      </svg>
                      <span className="absolute font-display font-bold text-3xl text-white">{docReport.complianceScore}%</span>
                    </div>
                    <h4 className="font-display font-semibold text-white">Score Documentaire</h4>
                    <p className="text-xs text-slate-400 mt-2">Évaluation RGPD rigoureuse</p>
                  </div>

                  {/* General feedback summary */}
                  <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 md:col-span-2 space-y-3">
                    <h4 className="font-display font-semibold text-white">Synthèse de conformité</h4>
                    <p className="text-sm text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-xl border border-white/5">
                      {docReport.generalFeedback}
                    </p>
                  </div>

                  {/* Detected Clauses List */}
                  <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 md:col-span-3 space-y-4">
                    <h4 className="font-display font-semibold text-white">Clauses Obligatoires Analysées (Art. 13)</h4>
                    
                    <div className="space-y-3">
                      {docReport.detectedClauses.map((clause: any, idx: number) => (
                        <div key={idx} className="p-4 rounded-xl border border-white/5 bg-slate-950/30">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-semibold text-sm text-white">{clause.clause}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              clause.status === 'COMPLIANT' ? 'bg-emerald-500/10 text-emerald-300' :
                              clause.status === 'PARTIAL' ? 'bg-amber-500/10 text-amber-400' :
                              'bg-rose-500/10 text-rose-300'
                            }`}>
                              {clause.status === 'COMPLIANT' ? 'Conforme' : clause.status === 'PARTIAL' ? 'Partiel' : 'Non conforme'}
                            </span>
                          </div>
                          {clause.text && (
                            <p className="text-xs text-slate-400 italic mb-2 bg-slate-950 p-2.5 rounded border-l-2 border-slate-700">
                              "{clause.text}"
                            </p>
                          )}
                          <p className="text-xs text-slate-300">{clause.feedback}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Missing Clauses & Remediation Texts */}
                  {docReport.missingClauses.length > 0 && (
                    <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40 md:col-span-3 space-y-4">
                      <h4 className="font-display font-semibold text-white text-rose-400">Plan d'Action - Clauses Manquantes & Textes Correctifs</h4>
                      <p className="text-xs text-slate-400">Copiez ces paragraphes rédigés par l'IA directement dans votre document actuel pour vous mettre en conformité légale.</p>
                      
                      <div className="space-y-4">
                        {docReport.missingClauses.map((clause: any, idx: number) => (
                          <div key={idx} className="p-5 rounded-xl border border-rose-500/10 bg-rose-950/5 space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-sm text-white flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-rose-400" />
                                {clause.clause}
                              </span>
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${
                                clause.importance === 'HIGH' ? 'bg-rose-500/20 text-rose-300' :
                                clause.importance === 'MEDIUM' ? 'bg-amber-500/20 text-amber-300' :
                                'bg-slate-500/20 text-slate-300'
                              }`}>
                                Priorité {clause.importance}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300"><strong>Infraction :</strong> {clause.reason}</p>
                            
                            <div className="relative mt-2">
                              <div className="text-xs font-semibold text-slate-400 mb-1">Clause légale rédigée :</div>
                              <pre className="text-xs text-slate-300 font-mono bg-slate-950 p-4 rounded-xl border border-white/5 white-space-pre-wrap overflow-x-auto select-all max-h-40 leading-relaxed pr-12">
                                {clause.remediation}
                              </pre>
                              <button
                                onClick={() => copyToClipboard(clause.remediation, idx)}
                                className="absolute top-8 right-3 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
                                title="Copier la clause"
                              >
                                {copiedIndex === idx ? (
                                  <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>
          )}
        </div>
      )}

    </div>
  );
}

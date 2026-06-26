'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shield, Search, FileSpreadsheet, Key, AlertTriangle, CheckCircle2, ArrowRight, Bell, HelpCircle, Sparkles } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function DashboardPage() {
  const [companyName, setCompanyName] = useState('Votre PME');
  const [globalScore, setGlobalScore] = useState<number | null>(null);
  const [siteStatus, setSiteStatus] = useState<'pending' | 'ok' | 'warning'>('pending');
  const [docStatus, setDocStatus] = useState<'pending' | 'ok' | 'warning'>('pending');
  const [registerCount, setRegisterCount] = useState(0);
  const [hasApiKey, setHasApiKey] = useState(false);
  
  // Checklist tasks loaded from audits
  const [actionTasks, setActionTasks] = useState<Array<{ id: string; label: string; priority: 'HIGH' | 'MEDIUM' | 'LOW'; completed: boolean }>>([]);

  useEffect(() => {
    // 1. Instant rendering from local storage cache
    const cachedCompanyName = localStorage.getItem('rgpd_company_name') || 'Votre PME';
    setCompanyName(cachedCompanyName);

    const provider = localStorage.getItem('rgpd_ai_provider');
    const key = localStorage.getItem(`rgpd_api_key_${provider}`);
    setHasApiKey(!!(provider && (key || provider === 'custom')));

    const cachedRegister = localStorage.getItem('rgpd_register_data');
    let activeFiches = 0;
    if (cachedRegister) {
      try {
        const parsed = JSON.parse(cachedRegister);
        activeFiches = Object.values(parsed.activities || {}).filter((a: any) => a.active).length;
        setRegisterCount(activeFiches);
      } catch (e) {}
    }

    const cachedSiteReport = localStorage.getItem('rgpd_last_site_report');
    const cachedDocReport = localStorage.getItem('rgpd_last_doc_report');
    
    // Process initial local cache to populate checklist
    const processReports = (siteReportStr: string | null, docReportStr: string | null) => {
      let siteScore = null;
      let docScore = null;
      const tempTasks: typeof actionTasks = [];

      if (siteReportStr) {
        try {
          const parsed = JSON.parse(siteReportStr);
          siteScore = parsed.complianceScore;
          setSiteStatus(siteScore >= 80 ? 'ok' : 'warning');
          
          if (!parsed.cookieBanner.detected) {
            tempTasks.push({ id: 'site_banner', label: "Installer un bandeau de consentement cookies conforme", priority: 'HIGH', completed: false });
          } else if (!parsed.cookieBanner.hasDeclineButton) {
            tempTasks.push({ id: 'site_decline', label: "Rendre le bouton 'Refuser' aussi visible que 'Accepter'", priority: 'HIGH', completed: false });
          }

          parsed.formsAudit.forEach((form: any, idx: number) => {
            if (!form.isCompliant) {
              tempTasks.push({ 
                id: `form_${idx}`, 
                label: `Ajouter une case de consentement sur le formulaire : ${form.idOrName}`, 
                priority: 'HIGH', 
                completed: false 
              });
            }
          });
        } catch (e) {}
      }

      if (docReportStr) {
        try {
          const parsed = JSON.parse(docReportStr);
          docScore = parsed.complianceScore;
          setDocStatus(docScore >= 80 ? 'ok' : 'warning');

          parsed.missingClauses.forEach((clause: any, idx: number) => {
            tempTasks.push({
              id: `doc_${idx}`,
              label: `Intégrer la clause corrective : ${clause.clause}`,
              priority: clause.importance || 'MEDIUM',
              completed: false
            });
          });
        } catch (e) {}
      }

      if (siteScore !== null && docScore !== null) {
        setGlobalScore(Math.round((siteScore + docScore) / 2));
      } else if (siteScore !== null) {
        setGlobalScore(siteScore);
      } else if (docScore !== null) {
        setGlobalScore(docScore);
      }

      // Default tasks if no audits
      if (tempTasks.length === 0) {
        if (!siteReportStr) {
          tempTasks.push({ id: 'init_site', label: "Lancer le premier audit technique de votre site internet", priority: 'HIGH', completed: false });
        }
        if (!docReportStr) {
          tempTasks.push({ id: 'init_doc', label: "Analyser votre politique de confidentialité ou vos CGU", priority: 'HIGH', completed: false });
        }
        if (!cachedRegister) {
          tempTasks.push({ id: 'init_reg', label: "Créer votre Registre des activités de traitement obligatoire", priority: 'HIGH', completed: false });
        }
      }

      setActionTasks(tempTasks);
    };

    processReports(cachedSiteReport, cachedDocReport);

    // 2. Fetch fresh data from Supabase if configured and user is logged in
    const fetchFreshData = async () => {
      if (!isSupabaseConfigured()) return;

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      try {
        // Fetch profile
        const { data: profile } = await supabase
          .from('profiles')
          .select('company_name')
          .eq('id', session.user.id)
          .single();
        
        if (profile?.company_name) {
          setCompanyName(profile.company_name);
          localStorage.setItem('rgpd_company_name', profile.company_name);
        }

        // Fetch latest site audit
        const { data: dbAudits } = await supabase
          .from('audits')
          .select('report_data, compliance_score')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false });

        let latestSiteReportStr = cachedSiteReport;
        let latestDocReportStr = cachedDocReport;

        if (dbAudits && dbAudits.length > 0) {
          // In this simplified model, we can filter by type in report_data or structure
          const siteAudit = dbAudits.find(a => a.report_data && 'cookieBanner' in a.report_data);
          const docAudit = dbAudits.find(a => a.report_data && 'missingClauses' in a.report_data);

          if (siteAudit) {
            latestSiteReportStr = JSON.stringify(siteAudit.report_data);
            localStorage.setItem('rgpd_last_site_report', latestSiteReportStr);
          }
          if (docAudit) {
            latestDocReportStr = JSON.stringify(docAudit.report_data);
            localStorage.setItem('rgpd_last_doc_report', latestDocReportStr);
          }
        }

        // Fetch register
        const { data: dbRegister } = await supabase
          .from('registers')
          .select('register_data')
          .eq('user_id', session.user.id)
          .single();

        if (dbRegister?.register_data) {
          const regStr = JSON.stringify(dbRegister.register_data);
          localStorage.setItem('rgpd_register_data', regStr);
          
          const parsed = dbRegister.register_data;
          const activeCount = Object.values(parsed.activities || {}).filter((a: any) => a.active).length;
          setRegisterCount(activeCount);
        }

        // Re-process reports with fresh cloud data
        processReports(latestSiteReportStr, latestDocReportStr);

      } catch (err) {
        console.error("Erreur lors de la synchronisation Supabase:", err);
      }
    };

    fetchFreshData();
  }, []);

  const toggleTask = (taskId: string) => {
    setActionTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t));
  };

  const completedCount = actionTasks.filter(t => t.completed).length;
  const progressPercent = actionTasks.length > 0 ? Math.round((completedCount / actionTasks.length) * 100) : 0;

  // Curated active regulation alerts feed (Veille)
  const alertsFeed = [
    {
      date: "24 Juin 2026",
      tag: "CNIL Directive",
      title: "Nouvelles sanctions sur les cookies traceurs sans refus explicite",
      desc: "La CNIL intensifie ses contrôles. Les PMEs dont le bouton 'Refuser tout' n'est pas au premier niveau risquent des mises en demeure sous 15 jours."
    },
    {
      date: "10 Mai 2026",
      tag: "Réglementation Européenne",
      title: "Entrée en vigueur des obligations de transparence de l'AI Act",
      desc: "Si votre site utilise un chatbot IA (type support client), vous devez obligatoirement informer l'utilisateur de l'interaction avec une machine."
    },
    {
      date: "12 Avril 2026",
      tag: "Sécurité des données",
      title: "Recrudescence d'attaques par rançongiciel ciblant les bases clients PME",
      desc: "Recommandation ANSSI : activez le double facteur sur vos CRM et chiffrez systématiquement vos exports de listes de contacts."
    }
  ];

  return (
    <div className="space-y-8">
      
      {/* HEADER SECTION */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Tableau de bord</span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">Bonjour, {companyName}</h1>
        <p className="text-sm text-slate-400 mt-1">Voici l'état actuel de votre conformité légale au RGPD.</p>
      </div>

      {/* KPI METRICS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* SCORE CARD */}
        <div className="glass-panel p-5 rounded-2xl border-white/5 bg-slate-950/20 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs text-slate-500 font-semibold uppercase">Score global</span>
            <Shield className={`w-5 h-5 ${globalScore !== null ? 'text-indigo-400' : 'text-slate-600'}`} />
          </div>
          <div className="my-4">
            <span className="text-4xl font-extrabold text-white">
              {globalScore !== null ? `${globalScore}%` : '--'}
            </span>
            <span className="block text-[10px] text-slate-500 mt-1">Conformité moyenne calculée</span>
          </div>
          {globalScore !== null ? (
            <div className={`text-xs font-semibold ${globalScore >= 80 ? 'text-emerald-400' : globalScore >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>
              {globalScore >= 80 ? 'Conformité saine' : globalScore >= 50 ? 'Améliorations requises' : 'Infractions majeures'}
            </div>
          ) : (
            <Link href="/dashboard/audit" className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1">
              Lancer l'audit
              <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </div>

        {/* WEBSITE AUDIT STATUS */}
        <div className="glass-panel p-5 rounded-2xl border-white/5 bg-slate-950/20 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs text-slate-500 font-semibold uppercase">Audit de site</span>
            <Search className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="my-4">
            <span className="text-lg font-bold text-white">
              {siteStatus === 'pending' ? 'Aucun scan' : siteStatus === 'ok' ? 'Conforme' : 'Non conforme'}
            </span>
            <span className="block text-[10px] text-slate-500 mt-1">Bandeau & traceurs de site</span>
          </div>
          <Link href="/dashboard/audit" className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1">
            {siteStatus === 'pending' ? 'Lancer le scan' : 'Voir les détails'}
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* TREATMENT REGISTER STATUS */}
        <div className="glass-panel p-5 rounded-2xl border-white/5 bg-slate-950/20 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs text-slate-500 font-semibold uppercase">Registre CNIL</span>
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="my-4">
            <span className="text-4xl font-extrabold text-white">{registerCount}</span>
            <span className="block text-[10px] text-slate-500 mt-1">Fiches d'activités actives</span>
          </div>
          <Link href="/dashboard/register" className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1">
            {registerCount === 0 ? 'Créer mon registre' : 'Gérer les fiches'}
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* AI KEYS STATUS */}
        <div className="glass-panel p-5 rounded-2xl border-white/5 bg-slate-950/20 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs text-slate-500 font-semibold uppercase">Clé d'IA (BYOK)</span>
            <Key className="w-5 h-5 text-purple-400" />
          </div>
          <div className="my-4">
            <span className="text-lg font-bold text-white">
              {hasApiKey ? 'Configurée' : 'Non configurée'}
            </span>
            <span className="block text-[10px] text-slate-500 mt-1">Calculateur de clauses</span>
          </div>
          <Link href="/dashboard/settings" className="text-xs text-purple-400 hover:text-purple-300 font-semibold flex items-center gap-1">
            {hasApiKey ? 'Gérer les clés' : 'Configurer ma clé'}
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

      </div>

      {/* DETAILED CONTENT SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Columns: Priority Action Plan */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 md:p-8 rounded-3xl border-white/10 bg-slate-950/20">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="font-display font-bold text-lg text-white">Plan d'action prioritaire</h3>
                <p className="text-xs text-slate-400 mt-1">Suivez les tâches requises pour sécuriser juridiquement votre entreprise.</p>
              </div>
              <span className="text-xs font-bold text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-lg">
                {progressPercent}% complété
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden mb-6">
              <div 
                className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>

            {/* Action Checklist */}
            <div className="space-y-3">
              {actionTasks.map((task) => (
                <div 
                  key={task.id}
                  onClick={() => toggleTask(task.id)}
                  className={`p-4 rounded-xl border transition cursor-pointer flex items-start gap-3.5 ${
                    task.completed 
                      ? 'border-white/5 bg-slate-950/10 opacity-50' 
                      : 'border-white/5 bg-slate-950/40 hover:border-white/10 hover:bg-slate-950/60'
                  }`}
                >
                  <input 
                    type="checkbox"
                    checked={task.completed}
                    readOnly
                    className="mt-1 w-4 h-4 text-indigo-600 border-white/10 rounded focus:ring-0 cursor-pointer bg-slate-950"
                  />
                  <div className="flex-grow">
                    <span className={`text-sm ${task.completed ? 'line-through text-slate-500' : 'text-slate-300'}`}>
                      {task.label}
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[9px] font-bold px-1.5 py-0.25 rounded uppercase tracking-wider ${
                        task.priority === 'HIGH' ? 'bg-rose-500/10 text-rose-400' :
                        task.priority === 'MEDIUM' ? 'bg-amber-500/10 text-amber-400' :
                        'bg-slate-500/10 text-slate-400'
                      }`}>
                        Priorité {task.priority}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Regulatory Alert Feed (Veille Active) */}
        <div className="space-y-6">
          <div className="glass-panel p-6 rounded-3xl border-white/10 bg-slate-950/20">
            <h3 className="font-display font-bold text-lg text-white mb-6 flex items-center gap-2">
              <Bell className="w-5 h-5 text-indigo-400 animate-pulse" />
              Veille réglementaire
            </h3>

            <div className="space-y-6">
              {alertsFeed.map((alert, idx) => (
                <div key={idx} className="space-y-2 border-b border-white/5 pb-4 last:border-0 last:pb-0">
                  <div className="flex justify-between items-center text-[10px] font-semibold text-slate-500">
                    <span>{alert.date}</span>
                    <span className="text-indigo-400 uppercase tracking-wide">{alert.tag}</span>
                  </div>
                  <h4 className="font-display font-bold text-xs text-white leading-tight">
                    {alert.title}
                  </h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {alert.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}

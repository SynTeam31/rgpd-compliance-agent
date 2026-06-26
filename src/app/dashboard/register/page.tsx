'use client';

import { useState, useEffect } from 'react';
import { FileSpreadsheet, Shield, CheckCircle2, ArrowRight, ArrowLeft, Download, Upload, Plus, Trash2, HelpCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface Activity {
  active: boolean;
  name: string;
  purpose: string;
  legalBasis: string;
  dataCategories: string[];
  dataSubjects: string;
  recipients: string;
  retentionPeriod: string;
  securityMeasures: string[];
}

interface RegisterData {
  companyName: string;
  dpoName: string;
  rgpdContact: string;
  activities: {
    clients: Activity;
    employees: Activity;
    suppliers: Activity;
  };
}

const INITIAL_DATA: RegisterData = {
  companyName: '',
  dpoName: 'Non désigné (DPO Externe virtuel)',
  rgpdContact: 'Direction Générale',
  activities: {
    clients: {
      active: true,
      name: 'Gestion de la clientèle et des prospects',
      purpose: 'Prospection commerciale, gestion des commandes, facturation, support client et fidélisation.',
      legalBasis: 'Exécution d\'un contrat (pour les clients) et Consentement (pour les newsletters/prospects)',
      dataCategories: ['Identité (nom, prénom)', 'Coordonnées (email, téléphone, adresse)', 'Données de paiement (RIB, historique d\'achats)'],
      dataSubjects: 'Clients actifs et prospects intéressés',
      recipients: 'Services commerciaux, marketing, comptabilité, prestataires d\'hébergement et de paiement (Stripe)',
      retentionPeriod: '3 ans à compter du dernier contact pour les prospects, 5 ans après la fin du contrat pour les clients (obligations légales facturation).',
      securityMeasures: ['Chiffrement SSL/TLS', 'Contrôle d\'accès (mots de passe forts)', 'Sauvegardes régulières']
    },
    employees: {
      active: true,
      name: 'Gestion des ressources humaines et de la paie',
      purpose: 'Gestion administrative, établissement des bulletins de paie, déclarations sociales et recrutement.',
      legalBasis: 'Obligation légale (code du travail) et Exécution d\'un contrat de travail',
      dataCategories: ['Identité (nom, prénom, date de naissance)', 'Numéro de Sécurité Sociale (NIR)', 'Coordonnées bancaires (RIB)', 'Données professionnelles (CV, contrat, diplômes)'],
      dataSubjects: 'Salariés actuels, anciens salariés et candidats',
      recipients: 'Service RH, comptabilité, organismes sociaux (URSSAF), mutuelle et hébergeur de paie',
      retentionPeriod: '5 ans après le départ du salarié pour le contrat, 50 ans pour les bulletins de paie (obligations légales archivage).',
      securityMeasures: ['Accès restreint aux seuls membres habilités', 'Chiffrement des dossiers personnels', 'Double authentification sur les outils RH']
    },
    suppliers: {
      active: true,
      name: 'Gestion des fournisseurs et des sous-traitants',
      purpose: 'Gestion des contrats de prestation, suivi des commandes, facturation et paiements.',
      legalBasis: 'Exécution d\'un contrat de partenariat ou de fourniture',
      dataCategories: ['Identité du contact (nom, prénom)', 'Coordonnées professionnelles (email, téléphone, adresse du siège)', 'Données de facturation (SIRET, RIB, factures)'],
      dataSubjects: 'Interlocuteurs chez les fournisseurs et prestataires',
      recipients: 'Direction générale, service achats, comptabilité',
      retentionPeriod: '5 ans après la fin de la relation contractuelle (prescription commerciale légale).',
      securityMeasures: ['Contrôle d\'accès par mot de passe', 'Clauses de confidentialité signées dans le contrat de sous-traitance']
    }
  }
};

export default function RegisterPage() {
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<RegisterData>(INITIAL_DATA);
  const [isCompleted, setIsCompleted] = useState(false);

  // Load saved register data on mount
  useEffect(() => {
    const saved = localStorage.getItem('rgpd_register_data');
    const company = localStorage.getItem('rgpd_company_name') || '';
    if (saved) {
      try {
        setFormData(JSON.parse(saved));
        setIsCompleted(true);
        setStep(4); // Go straight to summary if already completed
      } catch (e) {}
    } else if (company) {
      setFormData(prev => ({ ...prev, companyName: company }));
    }

    // Load fresh register from Supabase if authenticated
    const loadCloudRegister = async () => {
      if (!isSupabaseConfigured()) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      try {
        const { data, error } = await supabase
          .from('registers')
          .select('register_data')
          .eq('user_id', session.user.id)
          .single();

        if (data?.register_data) {
          setFormData(data.register_data);
          setIsCompleted(true);
          setStep(4);
          localStorage.setItem('rgpd_register_data', JSON.stringify(data.register_data));
        }
      } catch (err) {
        console.error("Erreur lors du chargement du registre depuis Supabase:", err);
      }
    };

    loadCloudRegister();
  }, []);

  const handleInputChange = (field: keyof RegisterData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleActivityToggle = (activityKey: keyof RegisterData['activities']) => {
    setFormData(prev => ({
      ...prev,
      activities: {
        ...prev.activities,
        [activityKey]: {
          ...prev.activities[activityKey],
          active: !prev.activities[activityKey].active
        }
      }
    }));
  };

  const handleActivityFieldChange = (
    activityKey: keyof RegisterData['activities'],
    field: keyof Activity,
    value: any
  ) => {
    setFormData(prev => ({
      ...prev,
      activities: {
        ...prev.activities,
        [activityKey]: {
          ...prev.activities[activityKey],
          [field]: value
        }
      }
    }));
  };

  const saveRegister = async () => {
    localStorage.setItem('rgpd_register_data', JSON.stringify(formData));
    localStorage.setItem('rgpd_company_name', formData.companyName);
    setIsCompleted(true);
    setStep(4); // Go to summary

    // Save to Supabase if authenticated
    if (isSupabaseConfigured()) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        try {
          await supabase.from('registers').upsert(
            {
              user_id: session.user.id,
              register_data: formData
            },
            { onConflict: 'user_id' }
          );
        } catch (err) {
          console.error("Erreur lors de la sauvegarde cloud du registre:", err);
        }
      }
    }
  };

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(formData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `registre-rgpd-${formData.companyName.toLowerCase().replace(/\s+/g, '-')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.companyName && parsed.activities) {
          setFormData(parsed);
          localStorage.setItem('rgpd_register_data', JSON.stringify(parsed));
          setIsCompleted(true);
          setStep(4);

          // Import to Supabase if authenticated
          if (isSupabaseConfigured()) {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
              await supabase.from('registers').upsert(
                {
                  user_id: session.user.id,
                  register_data: parsed
                },
                { onConflict: 'user_id' }
              );
            }
          }

          alert("Registre importé avec succès !");
        } else {
          throw new Error("Format de registre invalide.");
        }
      } catch (err) {
        alert("Erreur lors de la lecture du fichier. Veuillez utiliser un fichier JSON valide généré par cette application.");
      }
    };
    reader.readAsText(file);
  };

  const resetRegister = async () => {
    if (confirm("Voulez-vous vraiment réinitialiser le registre ? Vos modifications seront perdues.")) {
      setFormData({
        ...INITIAL_DATA,
        companyName: localStorage.getItem('rgpd_company_name') || ''
      });
      localStorage.removeItem('rgpd_register_data');
      setIsCompleted(false);
      setStep(0);

      // Delete from Supabase if authenticated
      if (isSupabaseConfigured()) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          try {
            await supabase.from('registers').delete().eq('user_id', session.user.id);
          } catch (err) {
            console.error("Erreur lors de la réinitialisation cloud du registre:", err);
          }
        }
      }
    }
  };

  return (
    <div className="space-y-8">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Registre Légal</span>
          <h1 className="font-display text-3xl font-bold text-white mt-1">Registre des Traitements</h1>
          <p className="text-sm text-slate-400 mt-1">
            L'Article 30 du RGPD impose à toute entreprise de tenir un registre des activités de traitement.
          </p>
        </div>

        {isCompleted && (
          <div className="flex gap-2">
            <button
              onClick={handleExportJSON}
              className="px-4 py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exporter JSON
            </button>
            <label className="px-4 py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              Importer JSON
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>
          </div>
        )}
      </div>

      {/* STEP 0: ORGANISM IDENTIFICATION */}
      {step === 0 && (
        <div className="glass-panel p-6 md:p-8 rounded-3xl border-white/10 bg-slate-950/20 space-y-6 max-w-xl">
          <h3 className="font-display font-semibold text-lg text-white">Étape 1 : Identification du responsable</h3>
          <p className="text-xs text-slate-400">Renseignez les détails de votre organisme pour figurer en tête du registre légal.</p>
          
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Nom de la PME (Responsable de traitement)</label>
              <input
                type="text"
                placeholder="Ex: Ma Société SAS"
                value={formData.companyName}
                onChange={(e) => handleInputChange('companyName', e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Délégué à la Protection des Données (DPO)</label>
              <input
                type="text"
                placeholder="Ex: Jean Dupont (ou laisser DPO virtuel)"
                value={formData.dpoName}
                onChange={(e) => handleInputChange('dpoName', e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Référent RGPD Interne</label>
              <input
                type="text"
                placeholder="Ex: Direction Générale, Service Juridique"
                value={formData.rgpdContact}
                onChange={(e) => handleInputChange('rgpdContact', e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/5 flex justify-end">
            <button
              onClick={() => setStep(1)}
              disabled={!formData.companyName}
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              Suivant : Gestion Clients
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEPS 1-3: CORE ACTIVITIES */}
      {step >= 1 && step <= 3 && (() => {
        const keys: Array<keyof RegisterData['activities']> = ['clients', 'employees', 'suppliers'];
        const currentKey = keys[step - 1];
        const activity = formData.activities[currentKey];

        return (
          <div className="glass-panel p-6 md:p-8 rounded-3xl border-white/10 bg-slate-950/20 space-y-6 max-w-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-white/5">
              <div>
                <span className="text-xs text-indigo-400 font-semibold uppercase">Activité {step} sur 3</span>
                <h3 className="font-display font-semibold text-lg text-white mt-1">{activity.name}</h3>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={activity.active}
                  onChange={() => handleActivityToggle(currentKey)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-950 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-slate-500 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600 peer-checked:after:bg-white"></div>
                <span className="ml-3 text-xs font-semibold text-slate-400 uppercase">Actif</span>
              </label>
            </div>

            {activity.active ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Objectif / Finalité du traitement</label>
                  <textarea
                    rows={2}
                    value={activity.purpose}
                    onChange={(e) => handleActivityFieldChange(currentKey, 'purpose', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Base juridique légale</label>
                  <input
                    type="text"
                    value={activity.legalBasis}
                    onChange={(e) => handleActivityFieldChange(currentKey, 'legalBasis', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Personnes dont les données sont collectées (Catégorie de sujets)</label>
                  <input
                    type="text"
                    value={activity.dataSubjects}
                    onChange={(e) => handleActivityFieldChange(currentKey, 'dataSubjects', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Destinataires des données</label>
                  <input
                    type="text"
                    value={activity.recipients}
                    onChange={(e) => handleActivityFieldChange(currentKey, 'recipients', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Durée de conservation des données</label>
                  <input
                    type="text"
                    value={activity.retentionPeriod}
                    onChange={(e) => handleActivityFieldChange(currentKey, 'retentionPeriod', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
                  />
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500 text-sm">
                Cette activité n'est pas pratiquée par votre PME. Elle sera omise du registre.
              </div>
            )}

            <div className="pt-4 border-t border-white/5 flex justify-between">
              <button
                onClick={() => setStep(step - 1)}
                className="px-5 py-3 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 text-sm font-semibold transition flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Précédent
              </button>
              <button
                onClick={() => {
                  if (step < 3) setStep(step + 1);
                  else saveRegister();
                }}
                className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition flex items-center gap-2 cursor-pointer"
              >
                {step < 3 ? 'Suivant' : 'Générer le Registre'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* STEP 4: SUMMARY & DETAILS (CNIL TABLE FORMAT) */}
      {step === 4 && (
        <div className="space-y-6 animate-fade-in">
          
          <div className="glass-panel p-6 rounded-2xl border-white/5 bg-slate-950/40">
            <h3 className="font-display font-semibold text-white mb-4">Informations de l'Organisme</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-950 border border-white/5">
                <span className="block text-[10px] text-slate-500 uppercase font-semibold">Responsable de traitement</span>
                <span className="font-semibold text-white mt-1 block">{formData.companyName}</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-white/5">
                <span className="block text-[10px] text-slate-500 uppercase font-semibold">Délégué à la protection (DPO)</span>
                <span className="font-semibold text-white mt-1 block">{formData.dpoName}</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-950 border border-white/5">
                <span className="block text-[10px] text-slate-500 uppercase font-semibold">Contact Référent RGPD</span>
                <span className="font-semibold text-white mt-1 block">{formData.rgpdContact}</span>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h3 className="font-display font-semibold text-lg text-white">Fiches d'Activités de Traitement Actives</h3>
            
            {Object.keys(formData.activities).map((key) => {
              const act = formData.activities[key as keyof RegisterData['activities']];
              if (!act.active) return null;

              return (
                <div key={key} className="glass-panel p-6 md:p-8 rounded-3xl border-white/10 bg-slate-950/20 space-y-4">
                  <div className="flex justify-between items-center border-b border-indigo-500/20 pb-3">
                    <h4 className="font-display font-bold text-base text-gradient">{act.name}</h4>
                    <span className="px-2.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                      Fiche Active
                    </span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6 text-sm">
                    <div className="space-y-3">
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase font-semibold">Finalité principale du traitement</span>
                        <p className="text-slate-300 mt-0.5">{act.purpose}</p>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase font-semibold">Base légale juridique</span>
                        <p className="text-slate-300 mt-0.5 font-medium">{act.legalBasis}</p>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase font-semibold">Personnes concernées</span>
                        <p className="text-slate-300 mt-0.5">{act.dataSubjects}</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase font-semibold">Destinataires habilités</span>
                        <p className="text-slate-300 mt-0.5">{act.recipients}</p>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase font-semibold">Durée de conservation des données</span>
                        <p className="text-slate-300 mt-0.5 font-bold text-cyan-400">{act.retentionPeriod}</p>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500 uppercase font-semibold">Mesures de sécurité</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {act.securityMeasures.map((measure, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded bg-slate-950 border border-white/5 text-slate-400 text-xs">
                              {measure}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-6 border-t border-white/5 flex gap-3">
            <button
              onClick={() => setStep(0)}
              className="px-5 py-3 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 text-sm font-semibold transition cursor-pointer"
            >
              Modifier le registre (Retour)
            </button>
            <button
              onClick={resetRegister}
              className="px-5 py-3 rounded-xl border border-rose-500/10 hover:bg-rose-950/10 text-rose-400 text-sm font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Réinitialiser le registre
            </button>
          </div>

        </div>
      )}

    </div>
  );
}

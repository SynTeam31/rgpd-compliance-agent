'use client';

import { useState, useEffect } from 'react';
import { Shield, Key, Eye, EyeOff, CheckCircle2, AlertTriangle, RefreshCw, Sparkles, HelpCircle } from 'lucide-react';

type Provider = 'gemini' | 'openai' | 'anthropic' | 'mistral' | 'groq' | 'custom';

interface ProviderConfig {
  id: Provider;
  name: string;
  defaultModel: string;
  logo: string;
  desc: string;
  placeholder: string;
  hasFreeOption: boolean;
  link: string;
}

const PROVIDERS: ProviderConfig[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    defaultModel: 'gemini-1.5-flash',
    logo: '♊',
    desc: 'Recommandé. Rapide, précis et dispose d\'une offre gratuite très généreuse.',
    placeholder: 'AIzaSy...',
    hasFreeOption: true,
    link: 'https://aistudio.google.com/'
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-3-5-sonnet-20240620',
    logo: '🤖',
    desc: 'Excellent pour l\'analyse juridique complexe et la rédaction de clauses.',
    placeholder: 'sk-ant-api03...',
    hasFreeOption: false,
    link: 'https://console.anthropic.com/'
  },
  {
    id: 'openai',
    name: 'OpenAI ChatGPT',
    defaultModel: 'gpt-4o-mini',
    logo: '🧠',
    desc: 'Le standard de l\'industrie. Très rapide et abordable avec gpt-4o-mini.',
    placeholder: 'sk-proj-...',
    hasFreeOption: false,
    link: 'https://platform.openai.com/'
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    defaultModel: 'mistral-large-latest',
    logo: '🥖',
    desc: 'L\'alternative souveraine française. Conforme aux standards européens.',
    placeholder: 'm-api-...',
    hasFreeOption: false,
    link: 'https://console.mistral.ai/'
  },
  {
    id: 'groq',
    name: 'Groq (Llama 3)',
    defaultModel: 'llama3-8b-8192',
    logo: '⚡',
    desc: 'Performances ultra-rapides pour des analyses quasi-instantanées.',
    placeholder: 'gsk_...',
    hasFreeOption: true,
    link: 'https://console.groq.com/'
  },
  {
    id: 'custom',
    name: 'Serveur Local (Ollama)',
    defaultModel: 'llama3',
    logo: '💻',
    desc: 'Pour une confidentialité absolue. Vos données ne quittent pas votre machine.',
    placeholder: 'Aucune clé requise',
    hasFreeOption: true,
    link: 'https://ollama.com/'
  }
];

export default function SettingsPage() {
  const [selectedProvider, setSelectedProvider] = useState<Provider>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [customUrl, setCustomUrl] = useState('http://localhost:11434/v1');
  const [customModel, setCustomModel] = useState('llama3');
  const [showKey, setShowKey] = useState(false);
  
  // Test connection states
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  // Load saved settings on mount
  useEffect(() => {
    const savedProvider = localStorage.getItem('rgpd_ai_provider') as Provider || 'gemini';
    setSelectedProvider(savedProvider);
    
    const savedKey = localStorage.getItem(`rgpd_api_key_${savedProvider}`) || '';
    setApiKey(savedKey);

    if (savedProvider === 'custom') {
      setCustomUrl(localStorage.getItem('rgpd_custom_url') || 'http://localhost:11434/v1');
      setCustomModel(localStorage.getItem('rgpd_custom_model') || 'llama3');
    }
  }, []);

  // Update key state when provider changes
  const handleProviderChange = (provider: Provider) => {
    setSelectedProvider(provider);
    setTestResult(null);
    
    // Load key for this specific provider
    const savedKey = localStorage.getItem(`rgpd_api_key_${provider}`) || '';
    setApiKey(savedKey);

    // Save provider selection
    localStorage.setItem('rgpd_ai_provider', provider);
    
    // Trigger custom event to update status bar in layout
    window.dispatchEvent(new Event('storage'));
  };

  const handleSaveSettings = () => {
    localStorage.setItem('rgpd_ai_provider', selectedProvider);
    localStorage.setItem(`rgpd_api_key_${selectedProvider}`, apiKey);
    
    if (selectedProvider === 'custom') {
      localStorage.setItem('rgpd_custom_url', customUrl);
      localStorage.setItem('rgpd_custom_model', customModel);
    }

    // Trigger storage event to sync sidebar layout
    window.dispatchEvent(new Event('storage'));

    setTestResult({
      success: true,
      msg: "Réglages enregistrés localement dans votre navigateur avec succès."
    });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      const activeModel = selectedProvider === 'custom' 
        ? customModel 
        : PROVIDERS.find(p => p.id === selectedProvider)?.defaultModel || '';

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: "Vérification de connexion.",
          provider: selectedProvider,
          model: activeModel,
          apiKey: selectedProvider === 'custom' ? 'none' : apiKey,
          customUrl: selectedProvider === 'custom' ? customUrl : undefined
        })
      });

      const data = await res.json();

      if (res.ok) {
        setTestResult({
          success: true,
          msg: `Connexion établie avec succès ! Le modèle répond correctement.`
        });
      } else {
        throw new Error(data.error || "La clé API ou l'URL de connexion est invalide.");
      }

    } catch (err: any) {
      setTestResult({
        success: false,
        msg: err.message || "Erreur de connexion. Veuillez vérifier vos clés ou votre serveur local."
      });
    } finally {
      setTesting(false);
    }
  };

  const activeProvider = PROVIDERS.find(p => p.id === selectedProvider)!;

  return (
    <div className="space-y-8">
      
      {/* HEADER TITLE */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Configuration</span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">Fournisseur d'IA & Clés API</h1>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Pour préserver votre vie privée et éliminer les coûts intermédiaires, vos clés API sont stockées **exclusivement dans votre navigateur** (`localStorage`). Elles ne transitent sur notre serveur que sous forme de requêtes chiffrées éphémères vers les API d'IA officielles.
        </p>
      </div>

      {/* PROVIDER GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {PROVIDERS.map((prov) => (
          <button
            key={prov.id}
            onClick={() => handleProviderChange(prov.id)}
            className={`glass-panel p-5 rounded-2xl text-left border transition-all duration-300 flex flex-col justify-between cursor-pointer ${
              selectedProvider === prov.id 
                ? 'border-indigo-500 bg-indigo-500/5 shadow-lg shadow-indigo-500/5' 
                : 'border-white/5 bg-slate-950/20 hover:border-white/10 hover:bg-slate-950/40'
            }`}
          >
            <div>
              <div className="flex justify-between items-center mb-3">
                <span className="text-2xl">{prov.logo}</span>
                {prov.hasFreeOption && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold uppercase tracking-wide">
                    Option Gratuite
                  </span>
                )}
              </div>
              <h3 className="font-display font-bold text-sm text-white">{prov.name}</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">{prov.desc}</p>
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-4">
              Modèle : {prov.defaultModel}
            </div>
          </button>
        ))}
      </div>

      {/* FORM CONFIGURATION PANEL */}
      <div className="glass-panel p-6 md:p-8 rounded-3xl border-white/10 bg-slate-950/20">
        <h2 className="font-display font-bold text-lg text-white mb-6 flex items-center gap-2">
          <Key className="w-5 h-5 text-indigo-400" />
          Réglages de connexion - {activeProvider.name}
        </h2>

        <div className="space-y-6 max-w-xl">
          {selectedProvider !== 'custom' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Clé API</label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  placeholder={activeProvider.placeholder}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full pl-4 pr-12 py-3 rounded-xl bg-slate-950/80 border border-white/10 text-white placeholder-slate-600 text-sm focus:outline-none focus:border-indigo-500/50 transition"
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-white"
                >
                  {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">URL de l'API locale (Ollama)</label>
                <input
                  type="text"
                  placeholder="Ex: http://localhost:11434/v1"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Nom du modèle local</label>
                <input
                  type="text"
                  placeholder="Ex: llama3, mistral, gemma"
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-white/10 text-white text-sm focus:outline-none focus:border-indigo-500/50 transition"
                />
              </div>
            </div>
          )}

          {/* ACTIONS AND TESTING */}
          <div className="flex flex-wrap gap-4 pt-4 border-t border-white/5">
            <button
              onClick={handleSaveSettings}
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer shadow-lg shadow-indigo-600/20"
            >
              Enregistrer les réglages
            </button>

            {selectedProvider !== 'custom' && !apiKey ? null : (
              <button
                onClick={handleTestConnection}
                disabled={testing}
                className="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-sm font-semibold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {testing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                    Test en cours...
                  </>
                ) : (
                  <>
                    Tester la connexion
                  </>
                )}
              </button>
            )}
          </div>

          {/* TEST RESULTS FEEDBACK */}
          {testResult && (
            <div className={`mt-4 p-4 rounded-xl border text-sm flex items-start gap-3 ${
              testResult.success 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' 
                : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
            }`}>
              {testResult.success ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
              )}
              <span>{testResult.msg}</span>
            </div>
          )}
        </div>
      </div>

      {/* EDUCATIONAL SECTION */}
      {selectedProvider === 'gemini' && (
        <div className="glass-panel p-6 rounded-2xl border-indigo-500/20 bg-indigo-950/5 flex flex-col md:flex-row items-start gap-5">
          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
            <Sparkles className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h4 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
              Comment obtenir une clé Google Gemini gratuite ?
              <HelpCircle className="w-4 h-4 text-slate-500" />
            </h4>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Google propose un accès développeur 100% gratuit à Gemini 1.5 Flash et Gemini 1.5 Pro via Google AI Studio. 
              Vous disposez de 15 requêtes par minute sans carte bancaire requise.
            </p>
            <ol className="list-decimal list-inside text-xs text-slate-300 mt-3 space-y-1">
              <li>Rendez-vous sur <a href={activeProvider.link} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Google AI Studio</a>.</li>
              <li>Connectez-vous avec votre compte Google.</li>
              <li>Cliquez sur <strong>"Get API key"</strong> en haut à gauche.</li>
              <li>Créez une clé dans un nouveau projet ou un projet existant, copiez-la et collez-la ci-dessus.</li>
            </ol>
          </div>
        </div>
      )}

    </div>
  );
}

/**
 * Multi-Provider LLM Integration Service
 * Supporting: Google Gemini, Anthropic Claude, OpenAI, Mistral, Groq, and Custom (Ollama)
 * Uses native fetch to keep dependencies at zero and ensure speed.
 */

export type AIProvider = 'gemini' | 'anthropic' | 'openai' | 'mistral' | 'groq' | 'custom';

export interface LLMRequestOptions {
  provider: AIProvider;
  model: string;
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  customUrl?: string; // For Ollama or other custom endpoints
}

export interface LegalAuditResult {
  complianceScore: number;
  missingClauses: Array<{
    clause: string;
    importance: 'HIGH' | 'MEDIUM' | 'LOW';
    reason: string;
    remediation: string;
  }>;
  detectedClauses: Array<{
    clause: string;
    status: 'COMPLIANT' | 'PARTIAL' | 'NON_COMPLIANT';
    text: string;
    feedback: string;
  }>;
  generalFeedback: string;
}

/**
 * Normalizes the response from different LLM providers into a standard text output.
 */
export async function callLLM(options: LLMRequestOptions): Promise<string> {
  const { provider, model, apiKey, systemPrompt, userPrompt, customUrl } = options;

  if (!apiKey && provider !== 'custom') {
    throw new Error(`Clé API manquante pour le fournisseur : ${provider}`);
  }

  try {
    switch (provider) {
      case 'openai':
        return await callOpenAI(model, apiKey, systemPrompt, userPrompt);
      case 'anthropic':
        return await callAnthropic(model, apiKey, systemPrompt, userPrompt);
      case 'gemini':
        return await callGemini(model, apiKey, systemPrompt, userPrompt);
      case 'mistral':
        return await callMistral(model, apiKey, systemPrompt, userPrompt);
      case 'groq':
        return await callGroq(model, apiKey, systemPrompt, userPrompt);
      case 'custom':
        return await callCustomOpenAI(customUrl || 'http://localhost:11434/v1', model, apiKey, systemPrompt, userPrompt);
      default:
        throw new Error(`Fournisseur d'IA non supporté : ${provider}`);
    }
  } catch (error: any) {
    console.error(`Erreur d'appel LLM (${provider}):`, error);
    throw new Error(`Erreur du service d'IA (${provider}) : ${error.message || error}`);
  }
}

/**
 * Call OpenAI API
 */
async function callOpenAI(model: string, apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Statut HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.choices[0]?.message?.content || '';
}

/**
 * Call Anthropic Claude API
 */
async function callAnthropic(model: string, apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: model || 'claude-3-5-sonnet-20240620',
      system: systemPrompt,
      messages: [
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 4000,
      temperature: 0.1
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Statut HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.content[0]?.text || '';
}

/**
 * Call Google Gemini API
 */
async function callGemini(model: string, apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const selectedModel = model || 'gemini-1.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: `${systemPrompt}\n\nVoici le document à analyser :\n\n${userPrompt}` }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1
      }
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Statut HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * Call Mistral AI API
 */
async function callMistral(model: string, apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model || 'mistral-large-latest',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Statut HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.choices[0]?.message?.content || '';
}

/**
 * Call Groq API
 */
async function callGroq(model: string, apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model || 'llama3-8b-8192',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Statut HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.choices[0]?.message?.content || '';
}

/**
 * Call custom OpenAI-compatible endpoint (Ollama, LocalAI, etc.)
 */
async function callCustomOpenAI(endpointUrl: string, model: string, apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const cleanUrl = endpointUrl.endsWith('/') ? endpointUrl.slice(0, -1) : endpointUrl;
  const url = `${cleanUrl}/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: model || 'llama3',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1
    })
  });

  if (!res.ok) {
    const err = await res.text().catch(() => 'Erreur inconnue');
    throw new Error(`Statut HTTP ${res.status} : ${err}`);
  }

  const data = await res.json();
  return data.choices[0]?.message?.content || '';
}

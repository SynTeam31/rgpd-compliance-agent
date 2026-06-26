import { NextRequest, NextResponse } from 'next/server';
import { callLLM, AIProvider, LegalAuditResult } from '@/lib/ai-service';

// System prompt to enforce strict GDPR evaluation and structured JSON output
const SYSTEM_PROMPT = `Tu es un expert juridique spécialisé dans le RGPD (Règlement Général sur la Protection des Données) et le droit du numérique français. 
Ton rôle est d'auditer de manière rigoureuse le document (Politique de Confidentialité, CGU, ou Mentions Légales) fourni par l'utilisateur (qui est une PME française).

Tu dois évaluer la conformité du document par rapport aux exigences obligatoires du RGPD et de la CNIL.
Tu dois renvoyer obligatoirement un objet JSON valide et structuré qui respecte exactement le schéma suivant. Ne mets aucun texte d'introduction ni de conclusion, renvoie uniquement le JSON.

Schéma JSON attendu :
{
  "complianceScore": <nombre entre 0 et 100 représentant le score global de conformité>,
  "missingClauses": [
    {
      "clause": "<nom de la clause obligatoire manquante ou très insuffisante parmi les 8 listées ci-dessous>",
      "importance": "<HIGH | MEDIUM | LOW>",
      "reason": "<explication claire de pourquoi cette clause est obligatoire sous le RGPD et ce qui manque>",
      "remediation": "<une proposition de paragraphe rédigée en français juridique clair, prête à être intégrée par l'entreprise pour se mettre en conformité>"
    }
  ],
  "detectedClauses": [
    {
      "clause": "<nom de la clause détectée>",
      "status": "<COMPLIANT | PARTIAL | NON_COMPLIANT>",
      "text": "<le court extrait du document qui prouve la présence ou l'insuffisance de la clause>",
      "feedback": "<évaluation constructive de la clause et comment l'améliorer si nécessaire>"
    }
  ],
  "generalFeedback": "<un résumé global de l'audit en français, encourageant mais rigoureux, expliquant les risques et la marche à suivre>"
}

Voici les 8 clauses obligatoires du RGPD que tu dois impérativement évaluer :
1. "Identité du responsable du traitement" (Qui collecte les données ? Nom de l'entreprise, contact)
2. "Finalités du traitement" (Pourquoi collectez-vous ces données ? Buts précis)
3. "Bases juridiques" (Sur quel fondement légal ? Consentement, exécution d'un contrat, intérêt légitime, etc.)
4. "Destinataires des données" (Qui a accès aux données ? Sous-traitants, aucun tiers, etc.)
5. "Durée de conservation" (Pendant combien de temps les données sont-elles conservées ? Durée chiffrée ou critères précis)
6. "Droits des personnes" (Droits d'accès, de rectification, d'effacement, de portabilité, d'opposition et de limitation)
7. "Modalités d'exercice des droits" (Comment l'utilisateur peut-il vous contacter pour exercer ses droits ? Email, adresse)
8. "Droit de réclamation auprès de la CNIL" (Mention explicite du droit d'introduire une réclamation auprès de la CNIL)

Sois extrêmement strict. Si une clause est présente mais floue (par exemple, "nous conservons vos données le temps nécessaire" sans précision), marque son statut à "PARTIAL" ou "NON_COMPLIANT" et explique comment la préciser. Si la mention de la CNIL est absente, c'est un risque HIGH obligatoire.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    
    // Support keys/options passed either in the body or in headers for maximum flexibility
    const text = body.text || '';
    const provider = (req.headers.get('x-provider') || body.provider || 'gemini') as AIProvider;
    const model = req.headers.get('x-model') || body.model || '';
    const apiKey = req.headers.get('x-api-key') || body.apiKey || '';
    const customUrl = req.headers.get('x-custom-url') || body.customUrl || undefined;

    if (!text) {
      return NextResponse.json(
        { error: "Le texte du document à analyser est manquant." },
        { status: 400 }
      );
    }

    if (!apiKey && provider !== 'custom') {
      return NextResponse.json(
        { error: `Clé API manquante pour le fournisseur : ${provider}. Veuillez la renseigner dans les réglages.` },
        { status: 400 }
      );
    }

    const userPrompt = `Voici le texte du document juridique à analyser :\n\n--- DEBUT DU DOCUMENT ---\n${text}\n--- FIN DU DOCUMENT ---`;

    const rawResponse = await callLLM({
      provider,
      model,
      apiKey,
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      customUrl
    });

    // Parse the JSON response securely
    let parsedResult: LegalAuditResult;
    try {
      // Clean up potential markdown code block backticks if the model returned them
      let cleanJson = rawResponse.trim();
      if (cleanJson.startsWith('```json')) {
        cleanJson = cleanJson.substring(7);
      }
      if (cleanJson.startsWith('```')) {
        cleanJson = cleanJson.substring(3);
      }
      if (cleanJson.endsWith('```')) {
        cleanJson = cleanJson.substring(0, cleanJson.length - 3);
      }
      parsedResult = JSON.parse(cleanJson.trim());
    } catch (parseError) {
      console.error("Erreur de parsing du JSON LLM. Réponse brute :", rawResponse);
      return NextResponse.json({
        error: "L'IA a renvoyé un format de réponse invalide. Veuillez réessayer.",
        rawResponse
      }, { status: 500 });
    }

    return NextResponse.json(parsedResult);

  } catch (error: any) {
    console.error("Erreur dans /api/analyze:", error);
    return NextResponse.json(
      { error: error.message || "Une erreur interne est survenue lors de l'analyse." },
      { status: 500 }
    );
  }
}

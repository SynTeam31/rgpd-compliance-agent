import puppeteer from 'puppeteer';
import { AuditReport } from './audit-engine';
import { LegalAuditResult } from './ai-service';

export interface PDFData {
  companyName: string;
  websiteUrl: string;
  auditReport?: AuditReport;
  documentAudit?: LegalAuditResult;
  registerData?: any; // The treatment register JSON
}

/**
 * Generates a beautiful PDF report from audit and register data.
 * Uses Puppeteer to print a print-styled HTML template to A4 PDF.
 */
export async function generatePDFReport(data: PDFData): Promise<Buffer> {
  const html = generateHTMLTemplate(data);

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu'
      ]
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    
    // Print to PDF with print-friendly margins and background colors enabled
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '15mm',
        bottom: '15mm',
        left: '15mm',
        right: '15mm'
      },
      displayHeaderFooter: true,
      headerTemplate: '<div style="font-size: 8px; color: #94a3b8; width: 100%; text-align: right; padding-right: 20px;">Rapport de Conformité RGPD</div>',
      footerTemplate: '<div style="font-size: 8px; color: #94a3b8; width: 100%; text-align: center;">Page <span class="pageNumber"></span> sur <span class="totalPages"></span></div>'
    });

    await browser.close();
    return Buffer.from(pdfBuffer);

  } catch (error: any) {
    console.error("Erreur lors de la génération du PDF avec Puppeteer:", error);
    if (browser) {
      try { await (browser as any).close(); } catch (e) {}
    }
    throw new Error(`Échec de la génération du rapport PDF : ${error.message || error}`);
  }
}

/**
 * Generates the print-friendly HTML template.
 */
function generateHTMLTemplate(data: PDFData): string {
  const { companyName, websiteUrl, auditReport, documentAudit, registerData } = data;
  const dateStr = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  
  // Calculate average score if both audits are present
  let globalScore = 100;
  if (auditReport && documentAudit) {
    globalScore = Math.round((auditReport.complianceScore + documentAudit.complianceScore) / 2);
  } else if (auditReport) {
    globalScore = auditReport.complianceScore;
  } else if (documentAudit) {
    globalScore = documentAudit.complianceScore;
  }

  return `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Rapport de Conformité RGPD - ${companyName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;600;700&display=swap');
    
    body {
      font-family: 'Inter', sans-serif;
      color: #1e293b;
      line-height: 1.5;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      -webkit-print-color-adjust: exact;
    }
    
    h1, h2, h3, h4 {
      font-family: 'Outfit', sans-serif;
      color: #0f172a;
      margin-top: 0;
    }
    
    /* Cover Page */
    .cover-page {
      height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-after: always;
      padding: 40px;
      box-sizing: border-box;
    }
    
    .cover-header {
      border-bottom: 2px solid #6366f1;
      padding-bottom: 20px;
    }
    
    .logo-text {
      font-size: 24px;
      font-weight: 700;
      color: #6366f1;
      font-family: 'Outfit', sans-serif;
    }
    
    .cover-body {
      margin: auto 0;
    }
    
    .cover-title {
      font-size: 38px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.2;
      margin-bottom: 15px;
    }
    
    .cover-subtitle {
      font-size: 18px;
      color: #475569;
      margin-bottom: 40px;
    }
    
    .meta-box {
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 24px;
      margin-top: 20px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 15px;
    }
    
    .meta-item {
      margin-bottom: 10px;
    }
    
    .meta-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
      font-weight: 600;
    }
    
    .meta-value {
      font-size: 15px;
      font-weight: 500;
      color: #1e293b;
    }
    
    .score-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100px;
      height: 100px;
      border-radius: 50%;
      color: white;
      font-size: 32px;
      font-weight: 700;
      font-family: 'Outfit', sans-serif;
      margin-top: 20px;
    }
    
    .score-green { background-color: #10b981; box-shadow: 0 4px 14px rgba(16, 185, 129, 0.4); }
    .score-orange { background-color: #f59e0b; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.4); }
    .score-red { background-color: #ef4444; box-shadow: 0 4px 14px rgba(239, 68, 68, 0.4); }
    
    /* Section Styles */
    .section {
      page-break-after: always;
      padding: 20px 0;
    }
    
    .section:last-child {
      page-break-after: avoid;
    }
    
    .section-title {
      font-size: 24px;
      font-weight: 600;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 8px;
      margin-bottom: 25px;
      color: #1e1b4b;
    }
    
    /* Tables & Info Cards */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 25px;
    }
    
    th {
      background-color: #f1f5f9;
      color: #475569;
      font-weight: 600;
      text-align: left;
      padding: 10px 12px;
      font-size: 13px;
      border-bottom: 2px solid #cbd5e1;
    }
    
    td {
      padding: 12px;
      font-size: 13px;
      border-bottom: 1px solid #e2e8f0;
    }
    
    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }
    
    .badge-success { background-color: #d1fae5; color: #065f46; }
    .badge-warning { background-color: #fef3c7; color: #92400e; }
    .badge-danger { background-color: #fee2e2; color: #991b1b; }
    
    .remediation-box {
      background-color: #fffbeb;
      border-left: 4px solid #f59e0b;
      padding: 15px;
      border-radius: 0 8px 8px 0;
      margin: 10px 0 20px 0;
      font-size: 13px;
    }
    
    .remediation-title {
      font-weight: 600;
      color: #92400e;
      margin-bottom: 5px;
    }
    
    .remediation-text {
      font-family: 'Courier New', Courier, monospace;
      background-color: #ffffff;
      padding: 10px;
      border: 1px solid #fef3c7;
      border-radius: 4px;
      white-space: pre-wrap;
      margin-top: 8px;
      color: #1e293b;
    }
    
    .alert-box {
      background-color: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 8px;
      padding: 15px;
      margin-bottom: 20px;
      font-size: 13px;
    }
    
    /* Page Break Helpers */
    .avoid-break {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>

  <!-- PAGE DE COUVERTURE -->
  <div class="cover-page">
    <div class="cover-header">
      <div class="logo-text">Conformité RGPD Agent</div>
    </div>
    <div class="cover-body">
      <div class="cover-title">Rapport d'Audit & Plan d'Action RGPD</div>
      <div class="cover-subtitle">Diagnostic de conformité automatisé et registre légal des activités de traitement.</div>
      
      <div class="score-badge ${globalScore >= 80 ? 'score-green' : globalScore >= 50 ? 'score-orange' : 'score-red'}">
        ${globalScore}%
      </div>
      
      <div class="meta-box">
        <div class="meta-item">
          <div class="meta-label">Entreprise</div>
          <div class="meta-value">${companyName}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Date du diagnostic</div>
          <div class="meta-value">${dateStr}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Site Internet</div>
          <div class="meta-value">${websiteUrl}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Statut global</div>
          <div class="meta-value" style="font-weight: bold; color: ${globalScore >= 80 ? '#10b981' : globalScore >= 50 ? '#f59e0b' : '#ef4444'};">
            ${globalScore >= 80 ? 'Satisfaisant' : globalScore >= 50 ? 'Améliorations requises' : 'Non conforme - Risques élevés'}
          </div>
        </div>
      </div>
    </div>
    <div style="font-size: 12px; color: #64748b;">
      Document confidentiel d'auto-évaluation généré automatiquement pour le compte de ${companyName}.
    </div>
  </div>

  <!-- SECTION 1 : AUDIT DU SITE WEB -->
  ${auditReport ? `
  <div class="section">
    <h2 class="section-title">1. Diagnostic du Site Web (${websiteUrl})</h2>
    <p style="font-size: 14px;">Cet audit technique analyse la présence de bandeaux de cookies, les scripts de tracking installés, et la conformité des formulaires de capture de données.</p>
    
    <div class="alert-box">
      <strong>Bilan Technique :</strong> ${auditReport.cookieBanner.details}
    </div>

    <h3>Bandeau de consentement & Cookies</h3>
    <table>
      <thead>
        <tr>
          <th>Élément Audité</th>
          <th>Statut</th>
          <th>Détails</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Bandeau de consentement cookies</td>
          <td><span class="badge ${auditReport.cookieBanner.detected ? 'badge-success' : 'badge-danger'}">${auditReport.cookieBanner.detected ? 'Détecté' : 'Manquant'}</span></td>
          <td>Détecte si un panneau CMP ou un bandeau d'acceptation est affiché.</td>
        </tr>
        <tr>
          <td>Facilité de refus (CNIL)</td>
          <td><span class="badge ${auditReport.cookieBanner.hasDeclineButton ? 'badge-success' : 'badge-danger'}">${auditReport.cookieBanner.hasDeclineButton ? 'Conforme' : 'Non conforme'}</span></td>
          <td>Refuser les cookies doit être aussi simple que les accepter.</td>
        </tr>
        <tr>
          <td>Lien Politique de Confidentialité</td>
          <td><span class="badge ${auditReport.privacyPolicy.linked ? 'badge-success' : 'badge-danger'}">${auditReport.privacyPolicy.linked ? 'Présent' : 'Manquant'}</span></td>
          <td>Le site doit comporter un lien visible vers la charte de confidentialité.</td>
        </tr>
      </tbody>
    </table>

    <h3 style="margin-top: 30px;">Scripts de Tracking Détectés</h3>
    <table>
      <thead>
        <tr>
          <th>Nom du Traceur</th>
          <th>Type</th>
          <th>État sur le site</th>
        </tr>
      </thead>
      <tbody>
        ${auditReport.trackingScripts.map(script => `
          <tr>
            <td><strong>${script.name}</strong></td>
            <td>${script.type}</td>
            <td><span class="badge ${script.detected ? 'badge-danger' : 'badge-success'}">${script.detected ? 'ACTIF (À encadrer)' : 'Absent'}</span></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    ${auditReport.formsAudit.length > 0 ? `
      <h3 style="margin-top: 30px;">Audit des Formulaires de contact/capture</h3>
      <table>
        <thead>
          <tr>
            <th>Identifiant Formulaire</th>
            <th>Case Consentement</th>
            <th>Lien Politique</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          ${auditReport.formsAudit.map(form => `
            <tr class="avoid-break">
              <td><strong>${form.idOrName}</strong></td>
              <td>${form.hasConsentCheckbox ? '✔️ Oui' : '❌ Non'}</td>
              <td>${form.hasPrivacyPolicyLink ? '✔️ Oui' : '❌ Non'}</td>
              <td>
                <span class="badge ${form.isCompliant ? 'badge-success' : 'badge-danger'}">
                  ${form.isCompliant ? 'Conforme' : 'Non conforme'}
                </span>
                <div style="font-size: 11px; color: #64748b; margin-top: 4px;">${form.feedback}</div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : '<p>Aucun formulaire de capture de données détecté sur la page d\'accueil.</p>'}
  </div>
  ` : ''}

  <!-- SECTION 2 : AUDIT DES TEXTES JURIDIQUES -->
  ${documentAudit ? `
  <div class="section">
    <h2 class="section-title">2. Analyse de la Politique de Confidentialité / CGU</h2>
    <p style="font-size: 14px;">Analyse juridique réalisée par Intelligence Artificielle évaluant la présence et la clarté des clauses obligatoires exigées par l'article 13 du RGPD.</p>
    
    <div class="alert-box">
      <strong>Synthèse de conformité :</strong> ${documentAudit.generalFeedback}
    </div>

    <h3>Statut des Clauses Obligatoires</h3>
    <table>
      <thead>
        <tr>
          <th>Clause obligatoire (Art. 13 RGPD)</th>
          <th>Conformité</th>
          <th>Remarques / Extraits analysés</th>
        </tr>
      </thead>
      <tbody>
        ${documentAudit.detectedClauses.map(clause => `
          <tr class="avoid-break">
            <td><strong>${clause.clause}</strong></td>
            <td>
              <span class="badge ${clause.status === 'COMPLIANT' ? 'badge-success' : clause.status === 'PARTIAL' ? 'badge-warning' : 'badge-danger'}">
                ${clause.status === 'COMPLIANT' ? 'Conforme' : clause.status === 'PARTIAL' ? 'Incomplète' : 'Non conforme'}
              </span>
            </td>
            <td>
              <div style="font-size: 12px; font-style: italic; color: #475569; margin-bottom: 5px;">"${clause.text}"</div>
              <div style="font-size: 12px; color: #64748b;">${clause.feedback}</div>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    ${documentAudit.missingClauses.length > 0 ? `
      <h3 style="margin-top: 35px; page-break-before: always;">Plan d'Action & Textes Correctifs Rédigés</h3>
      <p style="font-size: 13px; color: #475569;">Voici les clauses correctives prêtes à l'emploi. Copiez-collez ces paragraphes directement dans votre politique de confidentialité actuelle pour corriger les infractions.</p>
      
      ${documentAudit.missingClauses.map(clause => `
        <div class="remediation-box avoid-break">
          <div class="remediation-title">❌ CLAUSE MANQUANTE : ${clause.clause} (Priorité : ${clause.importance})</div>
          <div style="margin-bottom: 10px; color: #475569;"><strong>Pourquoi c'est obligatoire :</strong> ${clause.reason}</div>
          <div class="remediation-label" style="font-size: 11px; font-weight: 600; text-transform: uppercase; color: #92400e;">Modèle correctif à insérer :</div>
          <div class="remediation-text">${clause.remediation}</div>
        </div>
      `).join('')}
    ` : '<p style="color: #10b981; font-weight: 600;">Félicitations ! Aucune clause légale obligatoire n\'est manquante dans votre document.</p>'}
  </div>
  ` : ''}

  <!-- SECTION 3 : REGISTRE DE TRAITEMENT DES DONNEES -->
  ${registerData ? `
  <div class="section">
    <h2 class="section-title">3. Registre des Activités de Traitement</h2>
    <p style="font-size: 14px;">Le registre des activités de traitement est une <strong>obligation légale absolue</strong> (Article 30 du RGPD) pour toutes les entreprises collectant des données. Il a été généré sur la base des informations déclarées.</p>

    <div class="avoid-break" style="margin-bottom: 30px;">
      <h3>Fiche de l'organisme responsable</h3>
      <table style="background-color: #f8fafc;">
        <tbody>
          <tr>
            <td style="width: 40%; font-weight: 600;">Responsable du Traitement</td>
            <td>${companyName}</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Délégué à la Protection des Données (DPO)</td>
            <td>${registerData.dpoName || 'Non désigné (DPO Externe virtuel)'}</td>
          </tr>
          <tr>
            <td style="font-weight: 600;">Contact Référent RGPD</td>
            <td>${registerData.rgpdContact || 'Direction Générale'}</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${registerData.activities ? Object.keys(registerData.activities).map(key => {
      const act = registerData.activities[key];
      return `
        <div class="avoid-break" style="margin-top: 30px;">
          <h3 style="color: #6366f1; border-bottom: 1px dashed #6366f1; padding-bottom: 4px;">Activité : ${act.name}</h3>
          <p style="font-size: 12px; color: #475569; margin-top: -5px;"><strong>Finalité principale :</strong> ${act.purpose}</p>
          
          <table>
            <thead>
              <tr>
                <th style="width: 30%;">Paramètre légal</th>
                <th>Description déclarée / Conforme CNIL</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="font-weight: 600;">Base légale du traitement</td>
                <td><span class="badge badge-success">${act.legalBasis}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Catégories de données collectées</td>
                <td>${act.dataCategories ? act.dataCategories.join(', ') : 'Données d\'identification générales'}</td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Personnes concernées</td>
                <td>${act.dataSubjects || 'Clients et prospects'}</td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Destinataires des données</td>
                <td>${act.recipients || 'Services internes de l\'entreprise, sous-traitants d\'hébergement'}</td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Durée de conservation des données</td>
                <td><strong>${act.retentionPeriod}</strong></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Mesures de sécurité techniques</td>
                <td>${act.securityMeasures ? act.securityMeasures.join(', ') : 'Chiffrement SSL, Contrôle d\'accès par mot de passe'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    }).join('') : '<p>Aucune activité de traitement n\'a encore été déclarée.</p>'}
  </div>
  ` : ''}

</body>
</html>
  `;
}

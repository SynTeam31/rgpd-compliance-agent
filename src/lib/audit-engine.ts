import puppeteer from 'puppeteer';

export interface AuditReport {
  url: string;
  timestamp: string;
  isDeepAudit: boolean;
  complianceScore: number;
  cookieBanner: {
    detected: boolean;
    bannerIdOrClass?: string;
    hasAcceptButton: boolean;
    hasDeclineButton: boolean;
    details: string;
  };
  trackingScripts: Array<{
    name: string;
    detected: boolean;
    type: 'analytics' | 'marketing' | 'social' | 'other';
    snippetFound?: string;
  }>;
  formsAudit: Array<{
    idOrName: string;
    hasConsentCheckbox: boolean;
    hasPrivacyPolicyLink: boolean;
    fields: string[];
    isCompliant: boolean;
    feedback: string;
  }>;
  privacyPolicy: {
    linked: boolean;
    linksFound: string[];
    details: string;
  };
  cookiesSet: Array<{
    name: string;
    domain: string;
    expires?: number;
    httpOnly: boolean;
    secure: boolean;
    category: 'essential' | 'analytics' | 'marketing' | 'uncategorized';
  }>;
}

// Common tracking scripts signatures
const TRACKING_SIGNATURES = [
  { name: 'Google Analytics (GTag/GA)', type: 'analytics', pattern: /googletagmanager\.com\/gtag|google-analytics\.com|ga\(|gtag\(/i },
  { name: 'Facebook Pixel', type: 'marketing', pattern: /connect\.facebook\.net|fbq\(/i },
  { name: 'Google Tag Manager', type: 'analytics', pattern: /googletagmanager\.com\/gtm\.js/i },
  { name: 'Hotjar', type: 'analytics', pattern: /static\.hotjar\.com|hj\(/i },
  { name: 'LinkedIn Insight', type: 'marketing', pattern: /snap\.licdn\.com|_linkedin_partner_id/i },
  { name: 'HubSpot Analytics', type: 'analytics', pattern: /js\.hs-scripts\.com|track\.hubspot\.com/i },
  { name: 'TikTok Pixel', type: 'marketing', pattern: /analytics\.tiktok\.com|ttq\(/i }
];

// Categorize common cookies
function getCookieCategory(name: string): 'essential' | 'analytics' | 'marketing' | 'uncategorized' {
  const n = name.toLowerCase();
  if (n.startsWith('_ga') || n.startsWith('_gid') || n.startsWith('_gat') || n.includes('analytics') || n === 'pk_id' || n === 'pk_ses') {
    return 'analytics';
  }
  if (n.startsWith('_fbp') || n.includes('pixel') || n.includes('ads') || n.includes('remarketing') || n === 'fr' || n === 'tr') {
    return 'marketing';
  }
  if (n.includes('sess') || n.includes('auth') || n.includes('login') || n.includes('token') || n === 'phpsessid' || n === 'jsessionid' || n === 'csrf') {
    return 'essential';
  }
  return 'uncategorized';
}

/**
 * Performs a lightweight HTTP Fetch and Regex audit.
 * 100% free to run, fast, uses zero memory.
 */
export async function quickAudit(targetUrl: string): Promise<AuditReport> {
  const url = formatUrl(targetUrl);
  const timestamp = new Date().toISOString();
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 RGPD-Audit-Agent/1.0'
      },
      signal: AbortSignal.timeout(6000) // 6 second timeout
    });

    if (!response.ok) {
      throw new Error(`Le site a renvoyé un statut HTTP ${response.status}`);
    }

    const html = await response.text();
    
    // 1. Audit Cookie Banner
    const cookieBannerRegex = /(id|class)=["'][^"']*(cookie|consent|cmp|banner|tarteaucitron)[^"']*["']/i;
    const cookieBannerTextRegex = /(accepter les cookies|autoriser les cookies|consentement aux cookies|politique de cookies|accepter & fermer|refuser les cookies|parametrer les cookies)/i;
    const hasBannerContainer = cookieBannerRegex.test(html);
    const hasBannerText = cookieBannerTextRegex.test(html);
    const bannerDetected = hasBannerContainer || hasBannerText;
    
    const hasAccept = /accepter|autoriser|agree|accept/i.test(html) && bannerDetected;
    const hasDecline = /refuser|decline|reject|continuer sans accepter/i.test(html) && bannerDetected;

    // 2. Audit Tracking Scripts
    const trackingScripts = TRACKING_SIGNATURES.map(sig => {
      const match = html.match(sig.pattern);
      return {
        name: sig.name,
        detected: !!match,
        type: sig.type as any,
        snippetFound: match ? match[0] : undefined
      };
    });

    // 3. Audit Privacy Policy
    const privacyRegex = /href=["']([^"']*(politique|confidentialité|vie-privee|mentions-legales|privacy|legal-notice)[^"']*)["']/gi;
    const privacyLinks: string[] = [];
    let match;
    while ((match = privacyRegex.exec(html)) !== null) {
      if (match[1] && !privacyLinks.includes(match[1])) {
        privacyLinks.push(match[1]);
      }
    }
    const hasPrivacyLink = privacyLinks.length > 0;

    // 4. Audit Forms
    // Find all <form> structures in HTML using regex
    const formRegex = /<form[^>]*>([\s\S]*?)<\/form>/gi;
    const formsAudit: AuditReport['formsAudit'] = [];
    let formMatch;
    let formIndex = 1;

    while ((formMatch = formRegex.exec(html)) !== null) {
      const formContent = formMatch[1];
      const formTag = formMatch[0];
      
      // Extract form name or id
      const idMatch = formTag.match(/(id|name)=["']([^"']+)["']/i);
      const formId = idMatch ? idMatch[2] : `Formulaire #${formIndex++}`;
      
      // Skip login or search forms to avoid false positives
      if (formId.toLowerCase().includes('search') || formId.toLowerCase().includes('login') || formTag.toLowerCase().includes('type="search"')) {
        continue;
      }

      // Check for consent checkbox
      const checkboxRegex = /<input[^>]*type=["']checkbox["'][^>]*>/gi;
      const checkboxes = formContent.match(checkboxRegex) || [];
      
      // Check if checkbox is related to GDPR/consent
      const hasConsentCheckbox = checkboxes.some(cb => 
        /(rgpd|donnees|consent|accepte|privacy|newsletter|newsletter-consent)/i.test(cb) ||
        /(rgpd|données|consentement|j'accepte|vie privée)/i.test(formContent)
      );

      // Check for privacy policy link inside/near form
      const hasPrivacyPolicyLink = /(politique|confidentialité|privacy|mentions-legales)/i.test(formContent);

      // Detect fields
      const inputNameRegex = /name=["']([^"']+)["']/gi;
      const fields: string[] = [];
      let inputMatch;
      while ((inputMatch = inputNameRegex.exec(formContent)) !== null) {
        if (inputMatch[1] && !fields.includes(inputMatch[1]) && !['submit', 'button', 'hidden', 'csrf'].includes(inputMatch[1])) {
          fields.push(inputMatch[1]);
        }
      }

      const isCompliant = hasConsentCheckbox && hasPrivacyPolicyLink;
      let feedback = 'Conforme.';
      if (!hasConsentCheckbox) {
        feedback = "Manque une case à cocher de consentement explicite (obligatoire pour recueillir des données).";
      }
      if (!hasPrivacyPolicyLink) {
        feedback += (feedback === 'Conforme.' ? '' : ' ') + "Manque un lien vers la Politique de Confidentialité à proximité du bouton de validation.";
      }

      formsAudit.push({
        idOrName: formId,
        hasConsentCheckbox,
        hasPrivacyPolicyLink,
        fields,
        isCompliant,
        feedback
      });
    }

    // Calculate compliance score
    let score = 100;
    if (!bannerDetected) score -= 30;
    else {
      if (!hasAccept) score -= 10;
      if (!hasDecline) score -= 15; // Decline must be as easy as accept under CNIL rules
    }
    if (!hasPrivacyLink) score -= 25;
    
    const activeTracking = trackingScripts.filter(s => s.detected).length;
    if (activeTracking > 0 && !bannerDetected) {
      score -= 20; // High violation: trackers active without banner
    }

    formsAudit.forEach(f => {
      if (!f.isCompliant) score -= 10;
    });

    score = Math.max(10, Math.min(100, score));

    return {
      url,
      timestamp,
      isDeepAudit: false,
      complianceScore: Math.round(score),
      cookieBanner: {
        detected: bannerDetected,
        bannerIdOrClass: hasBannerContainer ? 'Détecté dans le DOM' : undefined,
        hasAcceptButton: hasAccept,
        hasDeclineButton: hasDecline,
        details: bannerDetected
          ? `Bandeau de cookies détecté. ${hasDecline ? 'Bouton de refus présent.' : 'ATTENTION : Bouton de refus manquant ou peu visible.'}`
          : "Aucun bandeau de consentement de cookies n'a été détecté sur la page d'accueil."
      },
      trackingScripts,
      formsAudit,
      privacyPolicy: {
        linked: hasPrivacyLink,
        linksFound: privacyLinks.slice(0, 5),
        details: hasPrivacyLink
          ? `Lien vers la politique de confidentialité ou mentions légales détecté (${privacyLinks[0]}).`
          : "Aucun lien de politique de confidentialité ou mentions légales n'a été détecté dans le code de la page."
      },
      cookiesSet: [] // Cannot detect cookies via simple HTTP Fetch reliably
    };

  } catch (error: any) {
    console.error("Erreur lors du quickAudit:", error);
    return createEmptyErrorReport(url, timestamp, false, error.message || 'Impossible d\'accéder au site');
  }
}

/**
 * Performs a deep Puppeteer browser audit.
 * Fully loads the page, executes JS, grabs active cookies, audits form objects.
 */
export async function deepAudit(targetUrl: string): Promise<AuditReport> {
  const url = formatUrl(targetUrl);
  const timestamp = new Date().toISOString();

  let browser;
  try {
    // Launch headless browser with optimizations
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-extensions'
      ]
    });

    const page = await browser.newPage();
    
    // Optimize resource loading (block images, fonts, styles to speed up and fit within limits)
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const type = req.resourceType();
      if (type === 'image' || type === 'font' || type === 'stylesheet') {
        req.abort();
      } else {
        req.continue();
      }
    });

    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1280, height: 800 });

    // Navigate to URL
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 8000 });

    // Extract HTML content
    const html = await page.content();

    // Extract Cookies set on initial load
    const puppeteerCookies = await page.cookies();
    const cookiesSet = puppeteerCookies.map(c => ({
      name: c.name,
      domain: c.domain,
      expires: c.expires,
      httpOnly: !!c.httpOnly,
      secure: !!c.secure,
      category: getCookieCategory(c.name)
    }));

    // 1. Audit Cookie Banner via DOM evaluation
    const bannerEvaluation = await page.evaluate(() => {
      const bannerKeywords = ['cookie', 'consent', 'cmp', 'banner', 'tarteaucitron'];
      const buttonsKeywords = ['accepter', 'refuser', 'agree', 'decline', 'reject', 'autoriser', 'continuer sans'];
      
      let detected = false;
      let elementIdOrClass = '';
      let hasAccept = false;
      let hasDecline = false;

      // Scan elements
      const allElements = Array.from(document.querySelectorAll('div, section, aside, dialog'));
      for (const el of allElements) {
        const id = el.id || '';
        const className = typeof el.className === 'string' ? el.className : '';
        const combined = (id + ' ' + className).toLowerCase();

        if (bannerKeywords.some(kw => combined.includes(kw))) {
          const visible = el.getBoundingClientRect().height > 0;
          if (visible || el.innerHTML.includes('cookie')) {
            detected = true;
            elementIdOrClass = (id ? `#${id}` : '') + (className ? `.${className.split(' ').join('.')}` : '');
            
            // Look for buttons inside this container
            const buttons = Array.from(el.querySelectorAll('button, a, input[type="button"]'));
            buttons.forEach(btn => {
              const txt = (btn.textContent || '').toLowerCase();
              if (/accepter|autoriser|agree|accept/i.test(txt)) hasAccept = true;
              if (/refuser|decline|reject|sans accepter/i.test(txt)) hasDecline = true;
            });
            break;
          }
        }
      }

      // Secondary text search in body if no container detected
      if (!detected) {
        const text = document.body?.innerText || '';
        if (/cookies|consentement/i.test(text) && /accepter/i.test(text)) {
          detected = true;
          hasAccept = true;
          if (/refuser|sans accepter/i.test(text)) hasDecline = true;
        }
      }

      return { detected, elementIdOrClass, hasAccept, hasDecline };
    });

    // 2. Audit Tracking Scripts
    const trackingScripts = TRACKING_SIGNATURES.map(sig => {
      const match = html.match(sig.pattern);
      return {
        name: sig.name,
        detected: !!match,
        type: sig.type as any,
        snippetFound: match ? match[0] : undefined
      };
    });

    // 3. Audit Privacy Policy Links
    const privacyLinks = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a'));
      const found: string[] = [];
      const keywords = ['politique', 'confidentialite', 'confidentialité', 'vie-privee', 'mentions-legales', 'privacy', 'legal'];
      
      links.forEach(link => {
        const href = link.href || '';
        const text = (link.textContent || '').toLowerCase();
        
        if (keywords.some(kw => href.toLowerCase().includes(kw) || text.includes(kw))) {
          if (href && !found.includes(href)) {
            found.push(href);
          }
        }
      });
      return found;
    });
    const hasPrivacyLink = privacyLinks.length > 0;

    // 4. Audit Forms in DOM
    const formsAudit = await page.evaluate(() => {
      const forms = Array.from(document.querySelectorAll('form'));
      const list: Array<{
        idOrName: string;
        hasConsentCheckbox: boolean;
        hasPrivacyPolicyLink: boolean;
        fields: string[];
        isCompliant: boolean;
        feedback: string;
      }> = [];

      forms.forEach((form, index) => {
        const formId = form.id || form.getAttribute('name') || `Formulaire #${index + 1}`;
        
        if (formId.toLowerCase().includes('search') || formId.toLowerCase().includes('login')) {
          return;
        }

        // Scan inputs
        const inputs = Array.from(form.querySelectorAll('input, textarea, select'));
        const fields: string[] = [];
        let hasConsentCheckbox = false;

        inputs.forEach(input => {
          const type = input.getAttribute('type') || 'text';
          const name = input.getAttribute('name') || input.id || '';
          
          if (name && !['submit', 'button', 'hidden', 'csrf'].includes(name.toLowerCase())) {
            fields.push(name);
          }

          if (type === 'checkbox') {
            const labelText = '';
            // Try to find label for this checkbox
            let label = form.querySelector(`label[for="${input.id}"]`);
            if (!label) {
              label = input.closest('label');
            }
            const combinedText = ((label?.textContent || '') + ' ' + name + ' ' + (input.getAttribute('class') || '')).toLowerCase();
            if (/(rgpd|donnee|consent|accepte|privacy|newsletter|politique)/i.test(combinedText)) {
              hasConsentCheckbox = true;
            }
          }
        });

        // Simple text scanning inside form for general terms
        const formHtml = form.innerHTML.toLowerCase();
        if (/(rgpd|données personnelles|politique de confidentialité|j'accepte)/i.test(formHtml)) {
          // If there is a checkbox, we assume it's consent
          if (form.querySelectorAll('input[type="checkbox"]').length > 0) {
            hasConsentCheckbox = true;
          }
        }

        const hasPrivacyPolicyLink = /(politique|confidentialité|privacy|mentions)/i.test(formHtml);
        const isCompliant = hasConsentCheckbox && hasPrivacyPolicyLink;
        
        let feedback = 'Conforme.';
        if (!hasConsentCheckbox) {
          feedback = "Manque une case à cocher de consentement explicite (obligatoire pour recueillir des données).";
        }
        if (!hasPrivacyPolicyLink) {
          feedback += (feedback === 'Conforme.' ? '' : ' ') + "Manque un lien vers la Politique de Confidentialité à proximité du bouton de validation.";
        }

        list.push({
          idOrName: formId,
          hasConsentCheckbox,
          hasPrivacyPolicyLink,
          fields,
          isCompliant,
          feedback
        });
      });

      return list;
    });

    await browser.close();

    // Calculate compliance score
    let score = 100;
    const banner = bannerEvaluation.detected;
    if (!banner) score -= 30;
    else {
      if (!bannerEvaluation.hasAccept) score -= 10;
      if (!bannerEvaluation.hasDecline) score -= 15; // Decline must be as easy as accept
    }
    if (!hasPrivacyLink) score -= 25;

    const activeTracking = trackingScripts.filter(s => s.detected).length;
    if (activeTracking > 0 && !banner) {
      score -= 20; // Trackers without banner
    }

    const nonEssentialCookiesSet = cookiesSet.filter(c => c.category !== 'essential').length;
    if (nonEssentialCookiesSet > 0 && !banner) {
      score -= 15; // Cookies set before consent banner detected
    }

    formsAudit.forEach(f => {
      if (!f.isCompliant) score -= 10;
    });

    score = Math.max(10, Math.min(100, score));

    return {
      url,
      timestamp,
      isDeepAudit: true,
      complianceScore: Math.round(score),
      cookieBanner: {
        detected: banner,
        bannerIdOrClass: bannerEvaluation.elementIdOrClass || undefined,
        hasAcceptButton: bannerEvaluation.hasAccept,
        hasDeclineButton: bannerEvaluation.hasDecline,
        details: banner
          ? `Bandeau de cookies détecté (${bannerEvaluation.elementIdOrClass}). ${bannerEvaluation.hasDecline ? 'Bouton de refus présent.' : 'ATTENTION : Bouton de refus manquant ou non conforme (le refus doit être aussi simple que l\'acceptation).'}`
          : "Aucun bandeau de consentement de cookies n'a été détecté. Vos scripts de tracking se lancent sans le consentement des utilisateurs."
      },
      trackingScripts,
      formsAudit,
      privacyPolicy: {
        linked: hasPrivacyLink,
        linksFound: privacyLinks.slice(0, 5),
        details: hasPrivacyLink
          ? `Lien vers la politique de confidentialité ou mentions légales détecté (${privacyLinks[0]}).`
          : "Aucun lien de politique de confidentialité ou mentions légales n'a été détecté. Obligation légale manquante."
      },
      cookiesSet
    };

  } catch (error: any) {
    console.warn("L'audit Puppeteer a échoué, bascule automatique sur l'audit rapide (HTTP Fetch) :", error.message);
    if (browser) {
      try { await (browser as any).close(); } catch (e) {}
    }
    // Fallback to quick fetch-based audit
    const report = await quickAudit(url);
    report.isDeepAudit = false; // Mark it as quick audit
    return report;
  }
}

/**
 * Helpers
 */
function formatUrl(url: string): string {
  let u = url.trim();
  if (!/^https?:\/\//i.test(u)) {
    u = 'https://' + u;
  }
  return u;
}

function createEmptyErrorReport(url: string, timestamp: string, isDeep: boolean, message: string): AuditReport {
  return {
    url,
    timestamp,
    isDeepAudit: isDeep,
    complianceScore: 30, // Default penalization for unreachable sites or heavy issues
    cookieBanner: { detected: false, hasAcceptButton: false, hasDeclineButton: false, details: `Erreur d'audit : ${message}` },
    trackingScripts: [],
    formsAudit: [],
    privacyPolicy: { linked: false, linksFound: [], details: "Impossible de scanner le site pour trouver la politique de confidentialité." },
    cookiesSet: []
  };
}

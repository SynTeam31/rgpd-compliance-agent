const puppeteer = require('puppeteer');

async function run() {
  console.log("Vérification du rendu des résultats...");
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  page.on('console', msg => {
    console.log(`[BROWSER CONSOLE] ${msg.type().toUpperCase()}: ${msg.text()}`);
  });

  page.on('pageerror', err => {
    console.error(`[BROWSER RUNTIME ERROR] ${err.message}`);
  });

  try {
    await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle0' });

    console.log("Saisie de 'google.fr'...");
    await page.type('input[placeholder="Ex: monentreprise.fr"]', 'google.fr');
    
    console.log("Clic sur le bouton 'Lancer l'audit'...");
    await page.click('button[type="submit"]');

    console.log("Attente de l'apparition de la section de résultats (#results-section)...");
    
    // Wait up to 8 seconds for the results section to render in the DOM
    await page.waitForSelector('#results-section', { timeout: 8000 });
    
    console.log("Section de résultats détectée ! Extraction des données de l'écran...");

    const results = await page.evaluate(() => {
      const scoreElement = document.querySelector('#results-section svg + span');
      const bannerStatus = document.querySelector('#results-section span.bg-rose-500\\/10, #results-section span.bg-emerald-500\\/10');
      
      return {
        scoreText: scoreElement ? scoreElement.textContent.trim() : 'Non trouvé',
        bannerText: bannerStatus ? bannerStatus.textContent.trim() : 'Non trouvé',
        htmlSnippet: document.querySelector('#results-section h2')?.textContent.trim()
      };
    });

    console.log("RESULTATS OBTENUS SUR L'ECRAN :", results);

  } catch (error) {
    console.error("Échec de la vérification des résultats :", error);
  } finally {
    await browser.close();
  }
}

run();

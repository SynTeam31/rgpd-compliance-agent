const puppeteer = require('puppeteer');

async function run() {
  console.log("Démarrage du diagnostic DOM Puppeteer...");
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

    // Inspect input and button before typing
    const beforeHtml = await page.evaluate(() => {
      const input = document.querySelector('input[placeholder="Ex: monentreprise.fr"]');
      const button = document.querySelector('button[type="submit"]');
      return {
        inputValue: input ? input.value : null,
        buttonDisabled: button ? button.hasAttribute('disabled') : null,
        buttonOuterHTML: button ? button.outerHTML : null
      };
    });
    console.log("AVANT SAISIE :", beforeHtml);

    // Type in the input
    console.log("Saisie de 'google.fr'...");
    await page.type('input[placeholder="Ex: monentreprise.fr"]', 'google.fr');

    // Wait a brief moment for React state to process
    await new Promise(resolve => setTimeout(resolve, 500));

    // Inspect input and button after typing
    const afterHtml = await page.evaluate(() => {
      const input = document.querySelector('input[placeholder="Ex: monentreprise.fr"]');
      const button = document.querySelector('button[type="submit"]');
      return {
        inputValue: input ? input.value : null,
        buttonDisabled: button ? button.hasAttribute('disabled') : null,
        buttonOuterHTML: button ? button.outerHTML : null
      };
    });
    console.log("APRES SAISIE :", afterHtml);

    if (afterHtml.buttonDisabled) {
      console.log("ATTENTION : Le bouton est toujours désactivé dans le DOM ! Hydratation compromise ou état bloqué.");
    } else {
      console.log("Le bouton est activé ! Clic en cours...");
      await page.click('button[type="submit"]');
      
      // Wait for loader
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const duringLoading = await page.evaluate(() => {
        const button = document.querySelector('button[type="submit"]');
        return {
          buttonText: button ? button.textContent.trim() : '',
          loadingVisible: document.body.innerHTML.includes("Connexion au serveur")
        };
      });
      console.log("PENDANT LE CHARGEMENT :", duringLoading);
    }

  } catch (error) {
    console.error("Erreur lors du diagnostic :", error);
  } finally {
    await browser.close();
  }
}

run();

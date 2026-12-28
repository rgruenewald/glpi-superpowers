const { expect } = require('@playwright/test');

// Only for tests that navigate straight to their own target. Playwright shares
// cookies with this page's fresh context, never with another test. Submit the
// real GLPI form but don't load the unrelated home page and its assets.
async function login(page, user = 'glpi', password = 'glpi') {
  const start = await page.request.get('/', { failOnStatusCode: true });
  const form = await page.evaluate(html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const login = doc.querySelector('#login_name')?.form;
    if (!login?.querySelector('#login_password')) throw new Error('Expected GLPI login form');
    return Object.fromEntries(new FormData(login, login.querySelector('[name=submit]')));
  }, await start.text());
  // Use only the context session, including for tests that inspect its cookie.
  delete form.login_remember;
  const origin = new URL(start.url()).origin;
  const response = await page.request.post('/front/login.php', {
    headers: { Origin: origin, Referer: start.url() },
    form: { ...form, login_name: user, login_password: password },
    maxRedirects: 0,
  });
  expect([302, 303]).toContain(response.status());
  const destination = new URL(response.headers().location, origin);
  expect(destination.origin).toBe(origin);
  expect(destination.pathname).toBe('/front/central.php');
}

module.exports = { login };

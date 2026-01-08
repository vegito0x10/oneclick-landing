const DEFAULT_APP_ORIGIN =
   process.env.NODE_ENV === 'production' ? 'https://app.tycn.io' : 'http://localhost:3000';

function normalizeBaseUrl(baseUrl: string) {
   if (baseUrl.startsWith('/')) {
      return baseUrl.replace(/\/$/, '');
   }
   return baseUrl.replace(/\/$/, '');
}

function buildAppUrl(path: string) {
   const rawBase = process.env['NEXT_PUBLIC_LANDING_APP_URL'] ?? DEFAULT_APP_ORIGIN;
   const base = normalizeBaseUrl(rawBase);

   if (base.startsWith('/')) {
      return `${base}${path}`;
   }

   return new URL(path, `${base}/`).toString();
}

export const APP_START_URL = buildAppUrl('/perps?modal=auth&from=landing');
export const APP_LOGIN_URL = buildAppUrl('/perps?modal=auth&from=landing');

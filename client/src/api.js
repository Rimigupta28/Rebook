import { demoApi } from './demoApi.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false';

export async function api(path, { token, ...options } = {}) {
  if (DEMO_MODE) return demoApi(path, { token, ...options });
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      },
      body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
    });
  } catch {
    throw new Error('ReBook API is offline. Configure MySQL, set VITE_DEMO_MODE=false, initialize the database with npm run db:init, and start the API with npm run dev -w server.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Unable to reach ReBook. Please try again.');
  return result;
}

export const coverFallback = () => {
  const artwork = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="680" viewBox="0 0 480 680"><rect width="480" height="680" fill="#eaf4ff"/><rect x="113" y="130" width="254" height="365" rx="12" fill="#0f9f78"/><path d="M240 155v315" stroke="#bcebdd" stroke-width="8"/><path d="M141 195h79M141 220h68M260 195h78M260 220h62" stroke="#bfdbfe" stroke-width="8" stroke-linecap="round"/><text x="240" y="550" text-anchor="middle" fill="#2563eb" font-family="sans-serif" font-size="24">A book to pass along</text></svg>';
  return `data:image/svg+xml,${encodeURIComponent(artwork)}`;
};

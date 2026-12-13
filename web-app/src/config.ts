/** Backend URL. In Docker the front is served behind nginx, which proxies `/api` to the backend. */
export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

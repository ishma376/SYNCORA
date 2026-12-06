export const API_URL =
    import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

// http becomes ws and https becomes wss automatically.
export const WS_URL = API_URL.replace(/^http/, 'ws') + '/ws';

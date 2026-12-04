
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

import './index.css';
import App from './App.tsx';
import AuthPage from './pages/AuthPage.tsx';
import SessionsPage from './pages/SessionsPage.tsx';
import WorkspacePage from './pages/WorkspacePage.tsx';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<App />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/sessions" element={<SessionsPage />} />
                <Route
                    path="/workspace/:sessionId"
                    element={<WorkspacePage />}
                />
            </Routes>
        </BrowserRouter>
    </StrictMode>,
);

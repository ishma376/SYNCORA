
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface AuthState {
    userId: string | null;
    email: string | null;
    token: string | null;
    isAuthenticated: boolean;

    login: (userId: string, email: string, token: string) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            userId: null,
            email: null,
            token: null,
            isAuthenticated: false,

            login: (userId, email, token) => {
                set({
                    userId,
                    email,
                    token,
                    isAuthenticated: true
                });
            },

            logout: () => {
                set({
                    userId: null,
                    email: null,
                    token: null,
                    isAuthenticated: false
                });
            }
        }),
        {
            name: 'syncora-auth-storage',
            storage: createJSONStorage(() => localStorage)
        }
    )
);


import { API_URL } from '../config';

const API_BASE_URL = `${API_URL}/api/auth`;

// Response received after successful registration.
export interface RegisterResponse {
    message: string;
    userId: string;
    email: string;
}

// Response received after successful login.
export interface LoginResponse {
    message: string;
    userId: string;
    email: string;
    token: string;
}

// Register a new SYNCORA account.
export async function registerUser(
    email: string,
    password: string
): Promise<RegisterResponse> {

    const response = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Registration failed.');
    }

    return data;
}

// Log in to an existing SYNCORA account.
export async function loginUser(
    email: string,
    password: string
): Promise<LoginResponse> {

    const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Login failed.');
    }

    return data;
}

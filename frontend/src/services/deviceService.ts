
import { API_URL } from '../config';

const API_BASE_URL = `${API_URL}/api/devices`;

interface DeviceResponse {
    deviceId: string;
    deviceName: string;
    deviceType: string;
    accessLevel?: string;
}

export type DeviceAccessLevel = 'EDITOR' | 'VIEWER';

export async function getOrRegisterDevice(
    token: string,
    userId: string
): Promise<string> {

    const storageKey = `syncora_device_${userId}`;
    const savedDeviceId = localStorage.getItem(storageKey);

    // Reuse the registered device if it still belongs to this user.
    if (savedDeviceId) {
        let verifyResponse: Response;

        try {
            verifyResponse = await fetch(
                `${API_BASE_URL}/${savedDeviceId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );
        } catch {
            // Offline: keep using the device registered earlier.
            return savedDeviceId;
        }

        if (verifyResponse.ok) {
            const device: DeviceResponse =
                await verifyResponse.json();

            return device.deviceId;
        }

        if (verifyResponse.status !== 404) {
            throw new Error('Could not verify the registered device.');
        }

        localStorage.removeItem(storageKey);
    }

    // Register this browser as a new device.
    const registerResponse = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
            deviceName: 'SYNCORA Web Browser',
            deviceType: 'WEB'
        })
    });

    const responseData = await registerResponse.json();

    if (!registerResponse.ok) {
        throw new Error(
            responseData.message || 'Could not register this device.'
        );
    }

    const registeredDevice = responseData as DeviceResponse;

    localStorage.setItem(storageKey, registeredDevice.deviceId);

    return registeredDevice.deviceId;
}

export async function getDeviceAccess(
    token: string,
    deviceId: string
): Promise<DeviceAccessLevel> {
    const response = await fetch(`${API_BASE_URL}/${deviceId}`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) {
        throw new Error('Could not load device access.');
    }

    const device = await response.json() as DeviceResponse;

    return device.accessLevel === 'VIEWER' ? 'VIEWER' : 'EDITOR';
}

export async function setDeviceAccess(
    token: string,
    deviceId: string,
    accessLevel: DeviceAccessLevel
): Promise<DeviceAccessLevel> {
    const response = await fetch(`${API_BASE_URL}/${deviceId}/access`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ accessLevel })
    });

    if (!response.ok) {
        throw new Error('Could not change device access.');
    }

    const device = await response.json() as DeviceResponse;

    return device.accessLevel === 'VIEWER' ? 'VIEWER' : 'EDITOR';
}

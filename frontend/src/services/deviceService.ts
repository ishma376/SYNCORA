
const API_BASE_URL = 'http://localhost:8080/api/devices';

interface DeviceResponse {
    deviceId: string;
    deviceName: string;
    deviceType: string;
}

export async function getOrRegisterDevice(
    token: string,
    userId: string
): Promise<string> {

    const storageKey = `syncora_device_${userId}`;
    const savedDeviceId = localStorage.getItem(storageKey);

    // Reuse the registered device if it still belongs to this user.
    if (savedDeviceId) {
        const verifyResponse = await fetch(
            `${API_BASE_URL}/${savedDeviceId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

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

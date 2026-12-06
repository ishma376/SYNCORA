
import { useNetworkStatus } from './hooks/useNetworkStatus';

function NetworkTest() {
    const isOnline = useNetworkStatus();

    return (
        <div style={{ padding: '30px', fontFamily: 'Arial' }}>
            <h1>SYNCORA Network Test</h1>

            <h2>
                Network Status: {isOnline ? 'ONLINE' : 'OFFLINE'}
            </h2>

            <p>
                {isOnline
                    ? 'Network connection is available.'
                    : 'Network connection is unavailable.'}
            </p>
        </div>
    );
}

export default NetworkTest;

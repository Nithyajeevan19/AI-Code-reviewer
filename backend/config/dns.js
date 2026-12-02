import dns from 'dns';

if (process.env.NODE_ENV !== 'production') {
    try {
        // Use Google and Cloudflare DNS locally to resolve Windows SRV record issues
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        console.log('Custom DNS servers set: 8.8.8.8, 1.1.1.1');
    } catch (error) {
        console.error('Failed to set custom DNS servers:', error);
    }
}

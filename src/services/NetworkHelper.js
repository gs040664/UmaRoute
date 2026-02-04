const { exec } = require('child_process');
const iconv = require('iconv-lite');

class NetworkHelper {
    static getAdapters() {
        return new Promise((resolve, reject) => {
            // Use calculated properties to extract values directly, ensuring we get strings/arrays of strings
            // instead of complex CIM objects.
            const psCommand = `
                Get-NetIPConfiguration | Select-Object InterfaceAlias, InterfaceIndex, 
                @{Name='IPv4Address'; Expression={$_.IPv4Address.IPAddress}}, 
                @{Name='IPv4DefaultGateway'; Expression={$_.IPv4DefaultGateway.NextHop}}, 
                NetProfile | ConvertTo-Json
            `.replace(/\s+/g, ' '); // Minify command

            exec(`powershell -Command "${psCommand}"`, { encoding: 'buffer' }, (error, stdout, stderr) => {
                if (error) {
                    console.error('Error fetching adapters:', stderr.toString());
                    return reject(error);
                }

                const output = stdout.toString('utf8');

                try {
                    let adapters = JSON.parse(output);
                    if (!Array.isArray(adapters)) {
                        adapters = [adapters];
                    }

                    // Format nicely
                    const formatted = adapters.map(a => {
                        // IP and Gateway can be arrays or single strings depending on PS output
                        let ip = Array.isArray(a.IPv4Address) ? a.IPv4Address[0] : a.IPv4Address;
                        let gateway = Array.isArray(a.IPv4DefaultGateway) ? a.IPv4DefaultGateway[0] : a.IPv4DefaultGateway;

                        return {
                            name: a.InterfaceAlias,
                            index: a.InterfaceIndex,
                            monitor: a.NetProfile ? a.NetProfile.Name : 'Unknown',
                            ip: ip || 'No IP',
                            gateway: gateway || null
                        };
                    }).filter(a => a.ip !== 'No IP'); // Only connected adapters

                    resolve(formatted);
                } catch (e) {
                    reject(e);
                }
            });
        });
    }

    // Helper to check if IP is in Japan (Simple external check)
    // We use a public API. This runs on client side usually, but backend has more power.
    static getIpLocation(ip) {
        return new Promise((resolve) => {
            // Using ipapi.co (free tier, rate limited but sufficient for single check)
            // Or ip-api.com
            // Add max-time 3 seconds to prevent hanging
            // Use --interface to force traffic through the specific adapter
            const cmd = `curl -s --max-time 3 --interface ${ip} http://ip-api.com/json`;
            exec(cmd, (err, stdout) => {
                if (err) return resolve(null);
                try {
                    const data = JSON.parse(stdout);
                    resolve(data.countryCode); // 'JP'
                } catch (e) {
                    resolve(null);
                }
            });
        });
    }

    // Check metric
    static getMetric(interfaceIndex) {
        return new Promise((resolve, reject) => {
            const cmd = `Get-NetIPInterface -InterfaceIndex ${interfaceIndex} -AddressFamily IPv4 | Select-Object -ExpandProperty InterfaceMetric`;
            exec(`powershell -Command "${cmd}"`, (err, stdout) => {
                if (err) return resolve(0); // Fail safe
                resolve(parseInt(stdout.trim()) || 0);
            });
        });
    }
}

module.exports = NetworkHelper;

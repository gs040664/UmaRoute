const { exec } = require('child_process');
const iconv = require('iconv-lite');

class NetworkHelper {
    static getAdapters() {
        return new Promise((resolve, reject) => {
            const psCommand = `Get-NetIPConfiguration | Select-Object InterfaceAlias, InterfaceIndex, IPv4Address, IPv4DefaultGateway, NetProfile | ConvertTo-Json`;

            exec(`powershell -Command "${psCommand}"`, { encoding: 'buffer' }, (error, stdout, stderr) => {
                if (error) {
                    console.error('Error fetching adapters:', stderr.toString());
                    return reject(error);
                }

                // Decode output (PowerShell uses local encoding usually, but JSON should be ASCII compatible mostly, 
                // but safe to decode if non-ASCII chars in Alias)
                // Actually modern PS Output to Json is usually UTF8 or ASCII.
                const output = stdout.toString('utf8');

                try {
                    let adapters = JSON.parse(output);
                    if (!Array.isArray(adapters)) {
                        adapters = [adapters];
                    }

                    // Format nicely
                    const formatted = adapters.map(a => ({
                        name: a.InterfaceAlias,
                        index: a.InterfaceIndex,
                        monitor: a.NetProfile ? a.NetProfile.Name : 'Unknown',
                        ip: a.IPv4Address ? (Array.isArray(a.IPv4Address) ? a.IPv4Address[0].IPAddress : a.IPv4Address.IPAddress) : 'No IP',
                        gateway: a.IPv4DefaultGateway ? (Array.isArray(a.IPv4DefaultGateway) ? a.IPv4DefaultGateway[0].NextHop : a.IPv4DefaultGateway.NextHop) : null
                    })).filter(a => a.ip !== 'No IP'); // Only connected adapters

                    resolve(formatted);
                } catch (e) {
                    reject(e);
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

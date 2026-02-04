const util = require('util');
// Polyfill for util.isObject and util.isFunction (deprecated in Node/Electron but used by sudo-prompt)
if (!util.isObject) {
    util.isObject = (arg) => typeof arg === 'object' && arg !== null;
}
if (!util.isFunction) {
    util.isFunction = (arg) => typeof arg === 'function';
}

const sudo = require('sudo-prompt');
const os = require('os');

const options = {
    name: 'UmaRoute'
};

class RouteService {
    static async addRoutes(routes, gateway, interfaceIndex) {
        // Build batch command
        // route add <IP> mask <MASK> <GATEWAY> metric 1 if <INDEX>
        // High priority metric for these routes (e.g. 1)

        const commands = [];
        routes.forEach(r => {
            // Special handling for Default Gateway (0.0.0.0)
            if (r.ip === '0.0.0.0') {
                // We cannot delete 0.0.0.0 globally as it kills internet.
                // We try 'change' (if exists) AND 'add' (if not exists).
                // Windows 'route change' updates metric if route exists on that interface/gateway.
                // We run both; one will succeed, one might fail (safe to ignore).
                commands.push(`route change ${r.ip} mask ${r.mask} ${gateway} metric 1 if ${interfaceIndex}`);
                commands.push(`route add ${r.ip} mask ${r.mask} ${gateway} metric 1 if ${interfaceIndex}`);
            } else {
                // Standard routes: Delete global conflict, then add specific
                commands.push(`route delete ${r.ip}`);
                commands.push(`route add ${r.ip} mask ${r.mask} ${gateway} metric 1 if ${interfaceIndex}`);
            }
        });

        const cmd = commands.join(' & ');

        return new Promise((resolve, reject) => {
            console.log("Executing Admin Command: ", cmd);
            sudo.exec(cmd, options, (error, stdout, stderr) => {
                if (error) {
                    return reject(error);
                }
                resolve(stdout);
            });
        });
    }

    static async deleteRoutes(routes) {
        const commands = [];
        routes.forEach(r => {
            // In Windows, including the mask ensures the route is correctly identified for deletion
            commands.push(`route delete ${r.ip} mask ${r.mask}`);
        });

        const cmd = commands.join(' & ');

        return new Promise((resolve, reject) => {
            console.log("Executing Delete Command: ", cmd);
            sudo.exec(cmd, options, (error, stdout, stderr) => {
                if (error) {
                    console.error("Delete Routes Error:", error);
                    return reject(error);
                }
                resolve(stdout);
            });
        });
    }

    static async setIsolationMode(interfaceIndex, enable) {
        // High metric (500) lowers priority, restoring to a very low value (e.g. 10)
        const metricValue = enable ? 500 : 10;

        // Use PowerShell with InterfaceIndex to avoid encoding issues with Chinese names (e.g., "區域連線")
        const cmd = `powershell -Command "Set-NetIPInterface -InterfaceIndex ${interfaceIndex} -InterfaceMetric ${metricValue}"`;

        return new Promise((resolve, reject) => {
            console.log(`Executing Isolation Command on Index ${interfaceIndex}: `, cmd);
            sudo.exec(cmd, options, (error, stdout, stderr) => {
                if (error) {
                    console.error("Set Isolation Error:", error);
                    return reject(error);
                }
                resolve(stdout);
            });
        });
    }

    static async setIPv6Status(interfaceIndex, enable) {
        // enable = true (Allow IPv6), enable = false (Block IPv6)
        // Use Piping from Get-NetAdapter to ensure we select by Index but apply to Binding
        const boolStr = enable ? '$true' : '$false';
        const cmd = `powershell -Command "Get-NetAdapter -InterfaceIndex ${interfaceIndex} | Set-NetAdapterBinding -ComponentID ms_tcpip6 -Enabled ${boolStr}"`;

        return new Promise((resolve, reject) => {
            console.log(`Setting IPv6 Status on Index ${interfaceIndex} to ${enable}: `, cmd);
            sudo.exec(cmd, options, (error, stdout, stderr) => {
                if (error) {
                    console.error("Set IPv6 Error:", error);
                    // Non-critical, resolve anyway but log
                    return resolve(stdout);
                }
                resolve(stdout);
            });
        });
    }
}

module.exports = RouteService;

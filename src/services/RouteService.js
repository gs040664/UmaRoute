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
            // Delete old route first just in case
            commands.push(`route delete ${r.ip}`);
            commands.push(`route add ${r.ip} mask ${r.mask} ${gateway} metric 1 if ${interfaceIndex}`);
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
            commands.push(`route delete ${r.ip}`);
        });

        const cmd = commands.join(' & ');

        return new Promise((resolve, reject) => {
            sudo.exec(cmd, options, (error, stdout, stderr) => {
                if (error) {
                    return reject(error);
                }
                resolve(stdout);
            });
        });
    }

    static async setIsolationMode(interfaceName, enable) {
        // Set metric to 500 if enable, else auto (usually around 15-50)
        // netsh interface ip set interface "Ethernet" metric=500
        const metric = enable ? 500 : "automatic";
        const cmd = `netsh interface ip set interface "${interfaceName}" metric=${metric}`;

        return new Promise((resolve, reject) => {
            sudo.exec(cmd, options, (error, stdout, stderr) => {
                if (error) {
                    return reject(error);
                }
                resolve(stdout);
            });
        });
    }
}

module.exports = RouteService;

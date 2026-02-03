// Cygames (Umamusume) Servers
// This is a known list of IP ranges used by Cygames
module.exports = {
    umamusume: [
        { ip: "203.104.248.0", mask: "255.255.248.0", desc: "Cygames Tokyo" },
        { ip: "203.104.225.0", mask: "255.255.255.0", desc: "Cygames Osaka" },
        // Add more known ranges if necessary
        // DMM Games
        { ip: "203.104.209.0", mask: "255.255.255.0", desc: "DMM" }
    ]
};

const NetworkHelper = require('./src/services/NetworkHelper');

(async () => {
    try {
        const adapters = await NetworkHelper.getAdapters();
        for (let a of adapters) {
            a.metric = await NetworkHelper.getMetric(a.index);
        }
        console.log(JSON.stringify(adapters, null, 2));
    } catch (e) {
        console.error(e);
    }
})();

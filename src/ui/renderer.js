const adapterSelect = document.getElementById('adapter-select');
const metricDisplay = document.getElementById('metric-display');
const gatewayDisplay = document.getElementById('gateway-display');
const isolationToggle = document.getElementById('isolation-toggle');
const btnApply = document.getElementById('btn-apply');
const btnReset = document.getElementById('btn-reset');
const statusDiv = document.getElementById('status-bar');
const serverList = document.getElementById('server-list');

let adapters = [];
let currentAdapter = null;
let isFirstLoad = true;

async function init() {
    try {
        if (isFirstLoad) status("正在掃描網路介面...");

        // Initial Load
        const servers = await window.electronAPI.getServers();
        renderServers(servers.umamusume);

        await updateAdapters();

        // Start polling every 3 seconds
        setInterval(updateAdapters, 3000);

        if (isFirstLoad) {
            status("就緒");
            isFirstLoad = false;
        }
    } catch (e) {
        status("初始化失敗: " + e.message);
    }
}

async function updateAdapters() {
    try {
        const newAdapters = await window.electronAPI.getAdapters();

        // Simple comparison to avoid re-rendering if nothing changed
        // We compare specific fields that matter
        const isDifferent = JSON.stringify(newAdapters.map(a => ({ i: a.index, ip: a.ip, m: a.metric }))) !==
            JSON.stringify(adapters.map(a => ({ i: a.index, ip: a.ip, m: a.metric })));

        if (isDifferent) {
            // Save current selection
            const savedInterfaceIndex = currentAdapter ? currentAdapter.index : null;

            adapters = newAdapters;
            renderAdapters();

            // Restore selection if it still exists
            if (savedInterfaceIndex) {
                const foundIdx = adapters.findIndex(a => a.index === savedInterfaceIndex);
                if (foundIdx !== -1) {
                    adapterSelect.value = foundIdx;
                    currentAdapter = adapters[foundIdx];
                    // Update display values in case metric/gateway changed
                    updateAdapterDisplay();
                } else {
                    // Selected adapter is gone
                    currentAdapter = null;
                    adapterSelect.value = "";
                    resetDisplay();
                }
            } else {
                // If no adapter was selected, or if the selected adapter is gone, reset display
                resetDisplay();
            }
        }
    } catch (e) {
        console.error("Auto-update failed:", e);
    }
}

function renderServers(servers) {
    serverList.innerHTML = servers.map(s => `<li>🟢 ${s.desc} (${s.ip}/${s.mask})</li>`).join('');
}

function renderAdapters() {
    // Determine explicitly what was selected (by value) to preserve it visually if we didn't rebuild,
    // but here we rebuild the options.
    const currentValue = adapterSelect.value;

    adapterSelect.innerHTML = '<option value="" disabled selected>請選擇 VPN 介面卡...</option>';
    adapters.forEach((a, idx) => {
        const option = document.createElement('option');
        option.value = idx;
        option.textContent = `${a.name} (${a.ip}) [Metric: ${a.metric}]`;
        adapterSelect.appendChild(option);
    });
    // Restore the previously selected value if it still exists
    if (currentValue && adapterSelect.querySelector(`option[value="${currentValue}"]`)) {
        adapterSelect.value = currentValue;
    }
}

function updateAdapterDisplay() {
    if (currentAdapter) {
        metricDisplay.textContent = currentAdapter.metric;
        // If gateway is null, show On-link
        gatewayDisplay.textContent = currentAdapter.gateway || "On-link (0.0.0.0)";

        // Only auto-check isolation on specific conditions or manual trigger? 
        // Let's just update the toggle based on reality
        // But avoid overriding user input if they are toggling it right now.
        // For simplicity, we sync toggle with reality:
        isolationToggle.checked = currentAdapter.metric >= 500;
    } else {
        resetDisplay();
    }
}

function resetDisplay() {
    metricDisplay.textContent = "-";
    gatewayDisplay.textContent = "-";
    isolationToggle.checked = false;
}

adapterSelect.addEventListener('change', (e) => {
    currentAdapter = adapters[e.target.value];
    updateAdapterDisplay();
});

isolationToggle.addEventListener('change', async (e) => {
    if (!currentAdapter) {
        e.target.checked = false;
        return alert('請先選擇介面卡');
    }

    status("正在設定隔離模式...");
    try {
        await window.electronAPI.setIsolation(currentAdapter.name, e.target.checked);
        status("隔離模式設定完成，正在重新整理網卡資訊...");
        // Refresh adapters to show new metric
        adapters = await window.electronAPI.getAdapters();
        renderAdapters();
        // Restore selection
        const idx = adapters.findIndex(a => a.index === currentAdapter.index);
        if (idx !== -1) {
            adapterSelect.value = idx;
            currentAdapter = adapters[idx];
            metricDisplay.textContent = currentAdapter.metric;
        }
    } catch (err) {
        status("錯誤: " + err);
        e.target.checked = !e.target.checked; // Revert
    }
});

btnApply.addEventListener('click', async () => {
    if (!currentAdapter) return alert('請先選擇介面卡');
    // If no gateway, use 0.0.0.0
    const gateway = currentAdapter.gateway || "0.0.0.0";

    status("正在寫入路由 (需要管理員權限)...");
    try {
        await window.electronAPI.addRoutes(currentAdapter.index, gateway);
        status("✅ 路由設定成功！流量應已導向 VPN。");
    } catch (err) {
        status("❌ 失敗: " + err);
    }
});

btnReset.addEventListener('click', async () => {
    status("正在執行完整還原...");
    try {
        // 1. Delete Static Routes
        await window.electronAPI.deleteRoutes();

        // 2. Reset Metric (Disable Isolation) if adapter is selected
        if (currentAdapter) {
            status("正在重設網卡優先權 (Metric)...");
            await window.electronAPI.setIsolation(currentAdapter.name, false);

            // Update UI State
            isolationToggle.checked = false;

            // Refresh Adapter Info to show new metric
            adapters = await window.electronAPI.getAdapters();
            const idx = adapters.findIndex(a => a.index === currentAdapter.index);
            if (idx !== -1) {
                // Update current reference but keep selection
                currentAdapter = adapters[idx];
                metricDisplay.textContent = currentAdapter.metric;
            }
        }

        status("✅ 還原完成：已清除路由並關閉隔離模式。其他程式現在可使用此 VPN。");
    } catch (err) {
        status("❌ 失敗: " + err);
    }
});

function status(msg) {
    statusDiv.textContent = msg;
}

init();

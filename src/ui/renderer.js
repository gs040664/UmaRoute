// UI Elements
const statusIndicator = document.getElementById('status-indicator');
const adapterNameDisplay = document.getElementById('adapter-name');
const adapterIpDisplay = document.getElementById('adapter-ip');
const adapterGatewayDisplay = document.getElementById('adapter-gateway');
const adapterSelectContainer = document.getElementById('adapter-select-container');
const adapterSelect = document.getElementById('adapter-select');

const btnStart = document.getElementById('btn-start');
const btnStop = document.getElementById('btn-stop');
const btnReset = document.getElementById('btn-reset');
const btnRefresh = document.getElementById('btn-refresh');

const statusText = document.getElementById('status-text');
const spinner = document.getElementById('spinner');

// State
let adapters = [];
let currentAdapter = null;
let isAutoDetectDone = false;
let isFirstLoad = true;

// Init
async function init() {
    setStatus("初始化中...", true);
    await updateAdapters(true); // Force check on load

    // No more polling
}

// Core Logic
async function updateAdapters(forceCheckLocation = false) {
    try {
        const newAdapters = await window.electronAPI.getAdapters();

        // Check if basic list changed
        const isDifferent = JSON.stringify(newAdapters.map(a => ({ i: a.index, ip: a.ip, m: a.metric }))) !==
            JSON.stringify(adapters.map(a => ({ i: a.index, ip: a.ip, m: a.metric })));

        if (isDifferent || forceCheckLocation || !isAutoDetectDone) {
            setStatus("正在掃描網路...", true);

            // Parallel Location Check
            // We do this if forced (Manual Refresh) OR if not done yet
            if (forceCheckLocation || !isAutoDetectDone) {
                // Only check connected adapters with gateway
                const candidates = newAdapters.filter(a => a.gateway);

                // Run checks in parallel
                await Promise.all(candidates.map(async (a) => {
                    const loc = await window.electronAPI.getIpLocation(a.ip);
                    if (loc === 'JP') {
                        a.isJapan = true;
                        console.log(`Japan IP Detected: ${a.name}`);
                    }
                }));
                // Merge flag back to main list
                candidates.forEach(c => {
                    const match = newAdapters.find(n => n.index === c.index);
                    if (match) match.isJapan = c.isJapan;
                });
            }

            // Update State
            const savedIndex = currentAdapter ? currentAdapter.index : null;
            adapters = newAdapters;

            // Find JP Adapter
            const jpAdapter = adapters.find(a => a.isJapan);

            // Logic:
            // 1. If JP adapter found & no current selection => Auto Select & Hide Menu
            // 2. If current selection exists => Keep it
            // 3. Else => Show Menu

            if (jpAdapter && !currentAdapter) {
                currentAdapter = jpAdapter;
                isAutoDetectDone = true;
                setStatus("已自動連接至日本 VPN", false);
                toggleSelector(false); // Hide selector
            } else if (savedIndex) {
                const found = adapters.find(a => a.index === savedIndex);
                if (found) {
                    currentAdapter = found;
                    // Preserve JP flag if re-detected
                    if (found.isJapan) toggleSelector(false);
                    else toggleSelector(true);
                } else {
                    currentAdapter = null;
                    toggleSelector(true);
                }
            } else {
                if (jpAdapter) {
                    // If we found one after refresh but we didn't auto-switch (maybe logic change?)
                    // Let's suggest it
                    adapterSelect.value = jpAdapter.index;
                    currentAdapter = jpAdapter;
                    toggleSelector(false);
                } else {
                    toggleSelector(true); // No selection, show menu
                }
            }

            renderSelector();
            updateDashboard();
            if (!isAutoDetectDone) setStatus("就緒", false);
            else setStatus("就緒", false);
        } else {
            setStatus("就緒", false);
        }
    } catch (e) {
        console.error(e);
        setStatus("更新失敗", false);
    }
}

// Refresh
btnRefresh.addEventListener('click', () => {
    updateAdapters(true); // Force location check
});


function renderSelector() {
    const currentVal = currentAdapter ? currentAdapter.index : "";
    adapterSelect.innerHTML = '<option value="" disabled selected>請選擇 VPN...</option>';
    adapters.forEach(a => {
        const option = document.createElement('option');
        option.value = a.index;
        const flag = a.isJapan ? '🇯🇵 ' : '';
        option.textContent = `${flag}${a.name} (${a.ip})`;
        adapterSelect.appendChild(option);
    });
    if (currentVal) adapterSelect.value = currentVal;
}

function updateDashboard() {
    if (currentAdapter) {
        const flag = currentAdapter.isJapan ? '🇯🇵 ' : '';
        adapterNameDisplay.textContent = `${flag}${currentAdapter.name}`;
        adapterIpDisplay.textContent = currentAdapter.ip;
        adapterGatewayDisplay.textContent = currentAdapter.gateway || "N/A";

        // Update Status Indicator based on Metric and Routes (Inferred)
        // This is a rough check. Real check would query routes.
        if (currentAdapter.metric === 500) {
            updateStatusIndicator('Split Routing Active', 'active');
        } else if (currentAdapter.metric === 10) {
            updateStatusIndicator('Global VPN Active', 'global');
        } else {
            updateStatusIndicator('Ready', '');
        }
    } else {
        adapterNameDisplay.textContent = "未選擇";
        adapterIpDisplay.textContent = "-";
        adapterGatewayDisplay.textContent = "-";
        updateStatusIndicator('Idle', '');
    }
}

function updateStatusIndicator(text, cls) {
    statusIndicator.textContent = text;
    statusIndicator.className = 'status-indicator ' + cls;
}

function toggleSelector(show) {
    if (show) adapterSelectContainer.classList.remove('hidden');
    else adapterSelectContainer.classList.add('hidden');
}

function setStatus(msg, loading) {
    statusText.textContent = msg;
    if (loading) spinner.classList.add('show');
    else spinner.classList.remove('show');
}

// Events
adapterSelect.addEventListener('change', (e) => {
    const idx = parseInt(e.target.value);
    currentAdapter = adapters.find(a => a.index === idx);
    updateDashboard();
});

// START (Split)
btnStart.addEventListener('click', async () => {
    if (!currentAdapter) return alert("請先確認 VPN 已連接");
    setStatus("正在啟動路由...", true);
    try {
        // 1. Enable IPv6 everywhere
        for (const a of adapters) await window.electronAPI.setIPv6(a.index, true);

        // 2. Set Metric 500
        await window.electronAPI.setIsolation(currentAdapter.index, true);

        // 3. Restore Gateways
        for (const a of adapters) {
            if (a.index !== currentAdapter.index && a.gateway) {
                await window.electronAPI.addRoutes(a.index, a.gateway, [{ ip: "0.0.0.0", mask: "0.0.0.0", desc: "Local" }]);
            }
        }

        // 4. Add Routes
        const gateway = currentAdapter.gateway || "0.0.0.0";
        await window.electronAPI.addRoutes(currentAdapter.index, gateway);

        setStatus("✅ 路由模式啟動", false);
        // Force refresh to update UI metric
        setTimeout(updateAdapters, 500);
    } catch (e) {
        setStatus("錯誤: " + e.message, false);
    }
});

// STOP (Global)
btnStop.addEventListener('click', async () => {
    if (!currentAdapter) return alert("請先確認 VPN 已連接");
    setStatus("正在切換全域模式...", true);
    try {
        // 1. Clean routes
        await window.electronAPI.deleteRoutes();

        // 2. Metric 10
        await window.electronAPI.setIsolation(currentAdapter.index, false);

        // 3. Force Global Route
        const gateway = currentAdapter.gateway || "0.0.0.0";
        await window.electronAPI.addRoutes(currentAdapter.index, gateway, [{ ip: "0.0.0.0", mask: "0.0.0.0", desc: "Global" }]);

        // 4. Block IPv6 & Demote
        for (const a of adapters) {
            if (a.index !== currentAdapter.index) {
                if (a.gateway) await window.electronAPI.setIsolation(a.index, true);
                await window.electronAPI.setIPv6(a.index, false);
            }
        }

        setStatus("✅ 全域模式啟動 (IPv6 阻斷)", false);
        setTimeout(updateAdapters, 500);
    } catch (e) {
        setStatus("錯誤: " + e.message, false);
    }
});

// RESET
btnReset.addEventListener('click', async () => {
    setStatus("正在還原...", true);
    try {
        const freshList = await window.electronAPI.getAdapters();
        for (const a of freshList) await window.electronAPI.setIPv6(a.index, true);

        await window.electronAPI.deleteRoutes();

        if (currentAdapter) {
            await window.electronAPI.setIsolation(currentAdapter.index, false);
        }

        setStatus("✅ 設定已還原", false);
        setTimeout(updateAdapters, 500);
    } catch (e) {
        setStatus("錯誤: " + e.message, false);
    }
});

init();

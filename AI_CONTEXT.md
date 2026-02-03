# UmaRoute 專案交接與 AI 協作指南 (AI Context v1.0.0)

本文件旨在協助後續接手的 AI Agent 快速理解專案脈絡、技術決策與潛在坑洞。

## 1. 專案背景 (Context)
*   **目標**: 解決使用者在玩《賽馬娘》時，希望只讓遊戲流量過 VPN，而不影響觀看影片或下載的網速。
*   **原始方案**: 曾考慮 C# WPF + 綁定 Process，但因複雜度與依賴問題，轉向 **Node.js/Electron + Route Table** 方案。
*   **目前狀態**: v1.0.0 已發布，功能穩定，已上傳 GitHub。

## 2. 關鍵技術決策 (Design Decisions)
*   **路由表 vs Process Binding**: 選擇修改系統路由表 (`route add`)。
    *   *優點*: 穩定、不需 Hook 遊戲進程 (避免反作弊偵測)、Windows 原生支援。
    *   *缺點*: 需管理員權限 (Admin)。
*   **Polling (輪詢) vs Events**: 網卡偵測採用每 3 秒 Polling。
    *   *原因*: Windows 網路狀態變更事件在 Node.js 中監聽較為複雜且不穩，Polling 實作簡單且對於此類應用足夠即時。

## 3. 已解決的技術債與地雷 (Critical Fixes & Pitfalls)
**接手開發時請務必注意以下與「環境」有關的特殊處理：**

### 3.1 `sudo-prompt` 相容性 (Polyfill)
*   **問題**: `sudo-prompt` 依賴 `util.isObject` 與 `util.isFunction`，這些在 Node.js 新版已被廢棄/移除。
*   **解法**: 在 `src/services/RouteService.js` 頂部手動加入了 Polyfill。
    ```javascript
    if (!util.isObject) util.isObject = ...
    ```
*   **注意**: 若更新依賴導致該檔案重置，需補回 Polyfill。

### 3.2 無 Gateway 的 VPN (On-link Routing)
*   **問題**: SoftEther 等 VPN 軟體的虛擬網卡有時沒有 Default Gateway，導致程式抓不到 Gateway 而報錯。
*   **解法**: 邏輯已修改為「若無 Gateway，則使用 `0.0.0.0`」。這在 `route.exe` 指令中代表 "On-link" (直接連線)。

### 3.3 Electron 打包陷阱
*   **ASAR Unpack**: `sudo-prompt` 必須從 ASAR 中解壓，否則無法呼叫外部的提升權限 script (`elevate.exe`/`command.cmd`)。
    *   *設定*: `package.json` -> `build.asarUnpack`
*   **啟動權限**: **絕對不要**在 `package.json` 中設定 `requestedExecutionLevel: requireAdministrator`。
    *   *原因*: 這會導致 Electron App 在某些電腦上啟動前就被防毒或 UAC 靜默攔截 (Silent Block)，使用者會看到轉圈圈後無反應。應讓 App 以普通權限啟動，僅在執行按鈕時觸發 `sudo-prompt`。

## 4. 專案結構圖
```
UmaRoute/
├── dist/                # 打包輸出 (exe)
├── src/
│   ├── config/
│   │   └── GameServers.js  # 遊戲 IP 列表
│   ├── services/
│   │   ├── NetworkHelper.js # PowerShell 網卡操作
│   │   └── RouteService.js  # 核心：路由與權限控制 (含 Polyfill)
│   └── ui/              # 前端介面 (HTML/CSS/JS)
├── main.js              # Electron Main Process (IPC Handling)
├── preload.js           # Context Bridge
└── package.json         # 依賴與 Build 設定
```

## 5. 未來優化建議
1.  **動態 IP 更新**: 目前 IP 寫死在 `GameServers.js`，未來可改為從 GitHub Raw 文件動態抓取。
2.  **多遊戲支援**: 架構已預留擴充性，可輕易新增其他遊戲的 IP 清單。
3.  **MacOS/Linux 支援**: 目前核心指令 (`route.exe`, `netsh`) 僅限 Windows，若需跨平台需重寫 `RouteService.js` 的底層邏輯。

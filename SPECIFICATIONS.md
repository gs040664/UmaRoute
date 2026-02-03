# UmaRoute 專案規格書 (Specifications v1.0.0)

## 1. 專案簡介
**UmaRoute** 是一個專為 Windows 設計的桌面應用程式，旨在解決特定線上遊戲（如《賽馬娘》）在 VPN 環境下的連線分流問題。透過操作系統的路由表 (Route Table) 與介面優先權 (Interface Metric)，實現「遊戲流量走 VPN、日常流量走一般網路」的分割通道 (Split Tunneling) 效果。

## 2. 技術架構
*   **核心框架**: [Electron](https://www.electronjs.org/) (Node.js + Chromium)
*   **語言**: JavaScript (CommonJS), HTML5, CSS3
*   **權限管理**: `sudo-prompt` (用於執行需 Admin 權限的指令)
*   **系統介接**: 
    *   PowerShell (取得網卡資訊)
    *   Windows CMD (`route.exe`, `netsh`)
*   **打包工具**: `electron-builder`

## 3. 功能詳解

### 3.1 網路介面卡偵測
*   **機制**: 應用程式啟動時及每 3 秒自動輪詢 (`Get-NetIPConfiguration`) 系統網卡。
*   **資訊**: 顯示網卡名稱 (Alias)、IP 位址、介面索引 (Index)、目前 Metric 值、預設閘道 (Gateway)。
*   **容錯**: 若 VPN 網卡未回傳 Default Gateway，系統自動以 `0.0.0.0` (On-link) 作為路由依據。

### 3.2 流量路由控制 (核心功能)
*   **目標伺服器**: 內建 Cygames/Umamusume 相關 IP 網段清單 (`src/config/GameServers.js`)。
*   **寫入路由**: 
    *   指令：`route add <IP> mask <MASK> <GATEWAY> metric 1 if <INDEX>`
    *   權限：透過 `sudo-prompt` 彈出 UAC 視窗請求一次性權限。
*   **移除路由**: 
    *   指令：`route delete <IP>`
    *   功能：還原網路狀態，清除專案寫入的規則。

### 3.3 流量隔離模式 (Isolation Mode)
*   **目的**: 防止 Windows 自動將 VPN 設為所有流量的預設出口。
*   **實作**: 
    *   **開啟**: 將 VPN 介面卡的 Interface Metric 設定為 **500** (極低優先權)。
    *   **關閉**: 將 Metric 還原為 **Automatic** (或較低數值如 1-50)。
*   **效果**: 讓 Web 瀏覽、Discord 等一般流量繞過 VPN，僅有被明確指定路由 (Metric 1) 的遊戲流量會強制通過 VPN。

### 3.4 應用程式狀態管理
*   **UI 更新**: 網卡列表與狀態會即時同步，若選定的網卡斷線，UI 會自動重置選擇。
*   **狀態回饋**: 底部狀態列顯示當前操作進度 (如「正在寫入路由...」、「授權失敗」等)。

## 4. 打包與部署
*   **格式**: Windows Executable (.exe)
*   **架構**: Portable (免安裝) 與 Setup (安裝檔)
*   **關鍵設定**:
    *   `asarUnpack`: 強制解壓 `sudo-prompt` 模組，避免執行路徑錯誤。
    *   **權限**: 移除 `requestedExecutionLevel: requireAdministrator`，改由程式內部動態請求權限，避免啟動失敗。

## 5. 系統需求
*   OS: Windows 10 / 11 (x64)
*   Network: 需安裝並連線 VPN (如 SoftEther VPN Client)

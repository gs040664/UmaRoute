# AI Handoff Document - UmaRoute V10

## 專案狀態 (Project Status)
**Current Version**: 1.0.0 (Build V10)
**Date**: 2026-02-04

## 核心變更與架構 (Core Architecture Changes V8-V10)

### 1. UI 重構 (Dashboard UI)
- **檔案**: `src/ui/index.html`, `src/ui/styles.css`, `src/ui/renderer.js`
- **設計**: 移除舊版 Toggle 開關，改為現代化 Dashboard。
- **操作邏輯**:
  - **Start (Split)**: 僅遊戲流量走 VPN (Metric 500 + Static Routes)。保留 IPv6。
  - **Stop (Global)**: 全域流量走 VPN (Metric 10 + 0.0.0.0 Route)。**強制阻斷 IPv6** 以防洩漏。
  - **Reset**: 清除路由、恢復 IPv6、恢復 Metric。

### 2. 網路偵測機制 (Network Detection)
- **檔案**: `src/services/NetworkHelper.js`
- **邏輯**:
  - `getAdapters`: 透過 PowerShell `Get-NetIPConfiguration` 獲取網卡列表。修正了 CIM Object 解析問題。
  - `getIpLocation`:
    - **並行處理 (Parallel)**: 前端並行發起請求，避免卡頓。
    - **介面綁定 (Interface Binding)**: 使用 `curl --interface <IP>` 強制指定出口，確保獲取該網卡的真實地理位置。
    - **超時控制 (Timeout)**: 設定 3 秒超時，防止 UI 凍結。

### 3. 路由控制 (Route Service)
- **檔案**: `src/services/RouteService.js`
- **關鍵修正**:
  - **中文網卡名稱支援**: 所有 PowerShell 指令 (`Set-NetIPInterface`) 改用 `InterfaceIndex` (數字) 傳遞，避開編碼問題。
  - **IPv6 控制**: 新增 `setIPv6Status` 方法，用於全域模式下阻斷非 VPN 網卡的 IPv6。

## 已知限制與注意事項 (Known Constraints)
1. **PowerShell 權限**: 必須以管理員身分執行 (`sudo-prompt` 已處理)。
2. **Curl 依賴**: 偵測功能依賴系統內建 `curl`。Windows 10/11 預設包含，但舊版可能需確認。
3. **GeoIP API**: 目前使用 `ip-api.com` (HTTP)。未來若需 HTTPS 或更高頻率，可能需更換 API Key。

## 未來維護建議 (Future Maintenance)
- 若使用者回報「偵測不到日本 IP」，請優先檢查 `curl` 是否被防毒軟體阻擋，或 VPN 是否不支援 Split Tunneling 導致無法指定出口。
- 若需新增遊戲，請更新 `src/config/GameServers.js`。

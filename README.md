# NoAIslop

**[中文说明](#中文说明) | [English](#english)**

---

## 中文说明

**NoAIslop** 是一个基于油猴（Tampermonkey / Violentmonkey）的浏览器脚本集合，用于自动识别并屏蔽各视频平台上带有 AIGC / AI 生成声明标签的低质内容。

### 支持平台

| 平台 | 状态 | 脚本文件 |
| :--- | :--- | :--- |
| 抖音网页版（`www.douyin.com`） | ✅ 已支持 | [`noaislop.user.js`](https://raw.githubusercontent.com/GreenDic/Tampermonkey-NoAIslop/main/noaislop.user.js) |
| Bilibili 网页版（`www.bilibili.com`） | 🚧 计划中 | — |
| TikTok 网页版（`www.tiktok.com`） | 🚧 计划中 | — |

### 核心思路与功能

* **AIGC 标签识别**：结合页面内存元数据与官方声明文案（创作者声明、平台疑似 AI 提示、含 AI 生成内容标识）进行检测，排除评论区、输入框与视频标题，尽量减少误伤。
* **三种模式自由切换**（页面右下角悬浮面板）：
  * `仅跳过`（默认）：触发「不感兴趣」并切换到下一条，不占用平台黑名单名额；
  * `拉黑+跳过`：调用平台网页版现有接口将作者写入**官方账号黑名单**（与移动端 App 同步），并跳过当前视频；
  * `暂停`：临时停止自动处理。
* **手动拉黑与评论区拉黑**：面板提供一键拉黑当前作者按钮；当前已支持版本同时保留了评论区一键拉黑 / 解除拉黑按钮。
* **撤回上一条**：支持撤回最近 10 条跳过或拉黑操作——若同时拉黑了作者，会自动调用官方接口解除拉黑并加入本页白名单防止再次误跳；若推荐流已移除该条视频导致无法回滑，面板会提供原视频打开链接。
* **防误伤与防风控**：自动拉黑前二次校验当前视频（防快速滑动误操作）；内置冷却间隔与单页自动拉黑上限；接口报错自动降级回 `仅跳过`。
* **导出记录**：支持一键导出 JSON 拉黑记录，方便留底备份或核查。
* **本地运行与免责声明**：首次使用需同意免责声明后才会启用，所有设置与记录仅保存在浏览器本地，不向任何第三方服务器发送数据。

### 安装方式

1. 安装浏览器扩展 **Tampermonkey** 或 **Violentmonkey**。
   * *提示：Chrome / Edge 138+ 需在扩展管理页开启「允许运行用户脚本」。*
2. 点击下方链接即可自动弹出安装界面，并支持后续自动更新：
   * **[👉 一键安装 NoAIslop（抖音网页版）](https://raw.githubusercontent.com/GreenDic/Tampermonkey-NoAIslop/main/noaislop.user.js)**
3. 打开对应视频平台并刷新页面，阅读并同意免责声明后即可使用。
4. **建议**：先在默认的 `仅跳过` 模式下确认识别准确率，再视需要切换到 `拉黑+跳过`。

### 注意事项

* 各视频平台的官方黑名单通常存在人数上限（请按需分配名额）。
* 平台随时可能调整前端结构或接口校验策略；如遇漏识别、误判或失效，欢迎提交 Issue 反馈。
* 本项目与各视频平台官方无关，账号风控及相关操作风险由使用者自行承担。

### 致谢与协议

* **上游代码致谢**：抖音版脚本的核心拉黑接口、数据读取、评论区拉黑按钮及免责声明框架源自 [Lun-OS/Tampermonkey-Douyin_BlockPlus](https://github.com/Lun-OS/Tampermonkey-Douyin_BlockPlus)（作者：[Lun.](https://github.com/Lun-OS)），上游原始部分继续适用 **MIT 协议**。
* **检测思路致谢**：抖音网页版三类 AI 声明标识的分类方式及「作者声明：」前缀兼容思路参考自 [Frequenk/douyin-enhancer-userscript](https://github.com/Frequenk/douyin-enhancer-userscript)（网页抖音体验增强，作者：[Frequenk](https://github.com/Frequenk)，GPL-3.0）。本项目仅参考其标签分类与设计思路，未直接复用其源代码。
* **本项目协议**：新增与修改部分适用 **MITNC-1.0**（SPDX: `LicenseRef-MITNC-1.0`，见 [the-shop/mitnc](https://github.com/the-shop/mitnc)）。
* 完整条款见仓库 `LICENSE` 文件。

---

## English

**NoAIslop** is a collection of userscripts (Tampermonkey / Violentmonkey) for detecting and skipping or blocking AIGC-labeled videos across video platforms.

### Supported Platforms

| Platform | Status | Script |
| :--- | :--- | :--- |
| Douyin Web (`www.douyin.com`) | ✅ Supported | [`noaislop.user.js`](https://raw.githubusercontent.com/GreenDic/Tampermonkey-NoAIslop/main/noaislop.user.js) |
| Bilibili Web (`www.bilibili.com`) | 🚧 Planned | — |
| TikTok Web (`www.tiktok.com`) | 🚧 Planned | — |

### Features

* **Dual-layer AIGC detection**: Inspects both in-memory video metadata and visible official disclosure labels (creator AI declarations, platform suspected AI notices, and "contains AI-generated content" tags), while excluding comments, inputs, and video captions to minimize false positives.
* **Three modes** (floating panel at the bottom-right corner):
  * `仅跳过` (Skip only, default): Triggers "Not Interested" and advances to the next video without using official blocklist slots.
  * `拉黑+跳过` (Block + Skip): Adds the creator to your **official platform account blocklist** (synced with the mobile App) and skips the video.
  * `暂停` (Pause): Temporarily pauses automatic handling.
* **Manual & comment blocking**: Includes a one-click button in the panel to block the current video's creator, plus one-click comment block/unblock buttons (where supported).
* **Undo last action**: Reverts up to 10 recent skips/blocks — automatically unblocks the creator if blocked, whitelists the video for the current session so it won't be skipped again, and displays a direct video link if the feed has already removed the item.
* **Safety guardrails**: Re-verifies the active video before executing an auto-block to avoid blocking the next creator during fast scrolling, enforces a cooldown and per-tab auto-block cap, and automatically falls back to Skip-only on request errors.
* **Export block log**: One-click JSON export of your recorded blocks for backup or review.
* **Local-only with disclaimer**: Inactive until you accept the first-run disclaimer. All settings and logs stay strictly in local browser storage.

### Installation

1. Install **Tampermonkey** or **Violentmonkey**.
   * *Note: On Chrome / Edge 138+, enable "Allow User Scripts" in extension settings.*
2. Click the link below to install (auto-updates from this repository):
   * **[👉 Install NoAIslop (Douyin Web)](https://raw.githubusercontent.com/GreenDic/Tampermonkey-NoAIslop/main/noaislop.user.js)**
3. Open/refresh the platform website and accept the disclaimer to start.
4. **Tip**: Verify accuracy in the default `仅跳过` (Skip only) mode before switching to `拉黑+跳过` (Block + Skip).

### Notes

* Official platform blocklists generally have account-count limits.
* Platforms may change their frontend DOM or API validation at any time. If a label is missed or blocking fails, feel free to open an Issue.
* This project is unaffiliated with any listed platform. Users assume all risks related to account actions or limits.

### Attribution & License

* **Upstream code**: The Douyin script's core block API, metadata extraction, comment block button, and disclaimer structure are derived from [Lun-OS/Tampermonkey-Douyin_BlockPlus](https://github.com/Lun-OS/Tampermonkey-Douyin_BlockPlus) (by [Lun.](https://github.com/Lun-OS)) and remain under the original **MIT License**.
* **Detection design reference**: The three-category classification of Douyin AI disclosure labels and optional prefix handling were inspired by [Frequenk/douyin-enhancer-userscript](https://github.com/Frequenk/douyin-enhancer-userscript) (by [Frequenk](https://github.com/Frequenk), GPL-3.0). Idea/design reference only; no source code was copied.
* **Project additions & modifications**: Licensed under **MITNC-1.0** (SPDX: `LicenseRef-MITNC-1.0`, see [the-shop/mitnc](https://github.com/the-shop/mitnc)).
* See `LICENSE` for full terms.

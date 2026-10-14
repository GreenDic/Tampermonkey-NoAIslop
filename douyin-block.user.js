// ==UserScript==
// @name         抖音一键拉黑·抖音弹幕跳转主页·抖音评论弹幕屏蔽词
// @namespace    https://github.com/Lun-OS/Tampermonkey-Douyin_BlockPlus
// @version      6.3
// @description  简单功能概括：无缝嵌入拉黑一键按钮在视频作者头像上方；抖音弹幕跳转主页、弹幕评论屏蔽词设置；右键弹幕追踪发布者；拉黑后自动触发不感兴趣；替换听抖音按钮为不感兴趣按钮...直接后台调用API接口，不干扰原有的用户交互体验
// @author       Lun.
// @match        https://www.douyin.com/*
// @match        https://www.douyin.com/
// @match        https://www.douyin.com/video/*
// @match        https://live.douyin.com/*
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      live.douyin.com
// @grant        unsafeWindow
// @license      MIT
// @run-at       document-end
// @downloadURL https://update.greasyfork.org/scripts/575489/%E6%8A%96%E9%9F%B3%E4%B8%80%E9%94%AE%E6%8B%89%E9%BB%91%C2%B7%E6%8A%96%E9%9F%B3%E5%BC%B9%E5%B9%95%E8%B7%B3%E8%BD%AC%E4%B8%BB%E9%A1%B5%C2%B7%E6%8A%96%E9%9F%B3%E8%AF%84%E8%AE%BA%E5%BC%B9%E5%B9%95%E5%B1%8F%E8%94%BD%E8%AF%8D.user.js
// @updateURL https://update.greasyfork.org/scripts/575489/%E6%8A%96%E9%9F%B3%E4%B8%80%E9%94%AE%E6%8B%89%E9%BB%91%C2%B7%E6%8A%96%E9%9F%B3%E5%BC%B9%E5%B9%95%E8%B7%B3%E8%BD%AC%E4%B8%BB%E9%A1%B5%C2%B7%E6%8A%96%E9%9F%B3%E8%AF%84%E8%AE%BA%E5%BC%B9%E5%B9%95%E5%B1%8F%E8%94%BD%E8%AF%8D.meta.js
// ==/UserScript==

(function() {
    'use strict';

    console.log('[抖音拉黑] v6.0 (弹幕接口拦截优化版)');

    // 清理旧版本的设置项
    localStorage.removeItem('douyin-block-comment-shortcut-enabled');

    // 添加样式
    GM_addStyle(`
        .douyin-block-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            margin-top: 8px;
            margin-bottom: 4px;
            position: relative;
            width: 48px;
            height: 48px;
            pointer-events: auto !important;
            z-index: 100;
            isolation: isolate;
        }
        .douyin-block-btn * {
            pointer-events: none !important;
        }
        /* 确保按钮区域完全阻挡鼠标事件 */
        .douyin-block-btn::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            pointer-events: auto;
            z-index: -1;
        }
        .douyin-block-btn .block-icon {
            width: 40px;
            height: 40px;
            border-radius: 8px;
            background: rgba(0, 0, 0, 0.25);
            border: 1px solid rgba(255, 255, 255, 0.3);
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
            backdrop-filter: blur(2px);
        }
        .douyin-block-btn:hover .block-icon {
            background: rgba(0, 0, 0, 0.25);
            border-color: rgba(255, 255, 255, 0.3);
        }
        .douyin-block-btn .block-icon svg {
            width: 22px;
            height: 22px;
            fill: rgba(255, 255, 255, 0.85);
            transition: all 0.2s ease;
        }
        .douyin-block-btn:hover .block-icon svg {
            fill: #fff;
            filter: drop-shadow(0 0 8px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 16px rgba(255, 255, 255, 0.6));
            transform: scale(1.1);
        }
        .douyin-block-btn.blocked .block-icon svg path {
            fill: #ff4444 !important;
        }
        .douyin-block-btn.blocked:hover .block-icon svg path {
            fill: #ff6666 !important;
        }
        .douyin-block-btn.blocked {
            background: rgba(255, 68, 68, 0.15) !important;
            border-radius: 50%;
        }
        .douyin-block-btn.blocked:hover {
            background: rgba(255, 68, 68, 0.25) !important;
        }
        .douyin-block-btn .block-tooltip-wrapper {
            position: absolute;
            left: -8px;
            top: 50%;
            transform: translateX(-100%) translateY(-50%);
            display: flex;
            align-items: center;
            pointer-events: none;
            opacity: 0;
            transition: opacity 0.2s;
            z-index: 1000;
        }
        .douyin-block-btn:hover .block-tooltip-wrapper {
            opacity: 1;
        }
        .douyin-block-btn .block-tooltip-content {
            background: rgba(37, 38, 50, 0.95);
            color: #fff;
            padding: 8px 12px;
            border-radius: 8px;
            font-size: 13px;
            white-space: nowrap;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            display: flex;
            align-items: center;
            gap: 6px;
        }
        .douyin-block-btn .block-tooltip-arrow {
            width: 7px;
            height: 24px;
            fill: rgba(37, 38, 50, 0.95);
            margin-left: -1px;
        }
        .douyin-block-btn .block-tooltip-shortcut {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 2px 6px;
            background: rgba(255, 255, 255, 0.15);
            border-radius: 4px;
            font-size: 11px;
            font-weight: 500;
            color: rgba(255, 255, 255, 0.9);
            min-width: 18px;
            text-align: center;
        }
        .douyin-comment-block-btn {
            display: inline-flex !important;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            padding: 4px;
            border-radius: 4px;
            background: transparent;
            transition: all 0.2s;
            position: relative;
            vertical-align: middle;
            margin-left: 4px;
            flex-shrink: 0;
        }
        .douyin-comment-block-btn:hover {
            background: transparent;
        }
        .douyin-comment-block-btn .block-icon {
            width: 20px;
            height: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .douyin-comment-block-btn .block-icon svg {
            width: 16px;
            height: 16px;
            fill: #61666d;
            transition: all 0.2s ease;
        }
        .douyin-comment-block-btn:hover .block-icon svg {
            fill: #fff;
            filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 12px rgba(255, 255, 255, 0.6));
            transform: scale(1.15);
        }
        .douyin-comment-block-btn.blocked .block-icon svg path {
            fill: #ff4444 !important;
        }
        .douyin-comment-block-btn.blocked:hover .block-icon svg path {
            fill: #ff6666 !important;
        }
        .douyin-comment-block-btn.blocked {
            background: rgba(255, 68, 68, 0.1) !important;
            border-radius: 4px;
        }
        .douyin-comment-block-btn.blocked:hover {
            background: rgba(255, 68, 68, 0.2) !important;
        }
        .live-block-btn:hover {
            background: rgba(0, 0, 0, 0.1);
            color: #fe2c55;
        }
        .douyin-block-toast {
            position: fixed;
            top: 60px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 0, 0, 0.8);
            color: #fff;
            padding: 12px 24px;
            border-radius: 8px;
            font-size: 14px;
            z-index: 99999;
            animation: fadeInOut 2s ease;
            pointer-events: none;
        }
        @keyframes fadeInOut {
            0% { opacity: 0; transform: translateX(-50%) scale(0.8); }
            20% { opacity: 1; transform: translateX(-50%) scale(1); }
            80% { opacity: 1; transform: translateX(-50%) scale(1); }
            100% { opacity: 0; transform: translateX(-50%) scale(0.8); }
        }
        .douyin-block-settings-overlay {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            background: rgba(0, 0, 0, 0.7) !important;
            z-index: 2147483647 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        }
        .douyin-block-settings-panel {
            background: #1a1a1a !important;
            border-radius: 12px !important;
            padding: 24px !important;
            min-width: 320px !important;
            color: #fff !important;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4) !important;
            border: 1px solid #333 !important;
        }
        .douyin-block-settings-title {
            font-size: 16px;
            font-weight: 600;
            margin-bottom: 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .douyin-block-settings-close {
            cursor: pointer;
            padding: 4px;
            opacity: 0.7;
        }
        .douyin-block-settings-close:hover {
            opacity: 1;
        }
        /* 开关按钮 - iOS 风格，与面板整体深色融合 */
        .douyin-block-settings-switch {
            position: relative;
            display: inline-block;
            width: 40px;
            height: 22px;
            flex-shrink: 0;
        }
        .douyin-block-settings-switch input {
            opacity: 0;
            width: 0;
            height: 0;
        }
        .douyin-block-settings-slider {
            position: absolute;
            cursor: pointer;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-color: #2a2a2a;
            transition: .25s ease;
            border-radius: 22px;
            border: 1px solid #3a3a3a;
        }
        .douyin-block-settings-slider::before {
            content: "";
            position: absolute;
            height: 16px;
            width: 16px;
            left: 2px;
            top: 50%;
            transform: translateY(-50%);
            background-color: #6a6a6a;
            transition: .25s ease;
            border-radius: 50%;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
        }
        .douyin-block-settings-switch input:checked + .douyin-block-settings-slider {
            background-color: #3a3a3a;
            border-color: #555;
        }
        .douyin-block-settings-switch input:checked + .douyin-block-settings-slider::before {
            transform: translateY(-50%) translateX(18px);
            background-color: #e0e0e0;
        }
        .douyin-block-settings-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 12px;
        }
        .douyin-block-settings-label {
            font-size: 14px;
            color: #ccc;
        }
        .douyin-block-settings-input {
            width: 100px;
            height: 32px;
            border: 1px solid #333;
            border-radius: 6px;
            background: #2a2a2a;
            color: #fff;
            text-align: center;
            font-size: 14px;
        }
        .douyin-block-settings-input:focus {
            outline: none;
            border-color: #fe2c55;
        }
        .douyin-block-settings-save {
            width: 100%;
            padding: 10px;
            background: #fe2c55;
            color: #fff;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            cursor: pointer;
            margin-top: 16px;
        }
        .douyin-block-settings-save:hover {
            background: #e6254b;
        }
        .douyin-block-settings-hint {
            font-size: 11px;
            color: #888;
            margin-top: 8px;
        }
        /* 360浏览器兼容性样式 */
        .douyin-comment-block-btn {
            -webkit-user-select: none;
            -moz-user-select: none;
            -ms-user-select: none;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
        }
        .douyin-comment-block-btn * {
            pointer-events: none;
        }
        /* 确保按钮在各种主题下可见 */
        @media (prefers-color-scheme: dark) {
            .douyin-comment-block-btn .block-icon svg {
                fill: #a0a0a0;
            }
        }
        /* 批量拉黑状态指示器 - 深色磨砂风格（与设置面板一致） */
        #douyin-batch-block-indicator {
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(28, 28, 30, 0.96);
            color: #e8e8e8;
            padding: 14px 20px;
            border-radius: 12px;
            font-size: 13px;
            z-index: 99999;
            pointer-events: none;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.25);
            display: none;
            line-height: 1.55;
            min-width: 220px;
            border: 1px solid #333;
            backdrop-filter: blur(12px) saturate(180%);
            -webkit-backdrop-filter: blur(12px) saturate(180%);
            animation: batchIndicatorSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes batchIndicatorSlideIn {
            from { transform: translateX(40px); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        #douyin-batch-block-indicator .batch-header {
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 600;
            font-size: 14px;
            margin-bottom: 6px;
            color: #f5f5f5;
        }
        #douyin-batch-block-indicator .batch-pulse-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #b8b8b8;
            box-shadow: 0 0 0 0 rgba(184, 184, 184, 0.7);
            animation: batchPulse 1.4s infinite;
        }
        @keyframes batchPulse {
            0% { box-shadow: 0 0 0 0 rgba(184, 184, 184, 0.7); }
            70% { box-shadow: 0 0 0 8px rgba(184, 184, 184, 0); }
            100% { box-shadow: 0 0 0 0 rgba(184, 184, 184, 0); }
        }
        #douyin-batch-block-indicator .batch-stats {
            display: flex;
            gap: 14px;
            font-size: 12px;
            opacity: 0.95;
            padding-top: 6px;
            border-top: 1px solid #333;
            margin-top: 4px;
            color: #cfcfcf;
        }
        #douyin-batch-block-indicator .batch-count {
            font-weight: 700;
            font-size: 15px;
            color: #ffffff;
        }
        #douyin-batch-block-indicator .batch-phase {
            font-size: 11px;
            opacity: 0.7;
            margin-top: 2px;
            color: #aaaaaa;
        }
        /* 评论区按钮的"批量已拉黑"过渡动画 */
        @keyframes batchBlockedFade {
            0% { transform: scale(1); }
            50% { transform: scale(1.25); }
            100% { transform: scale(1); }
        }
        .douyin-comment-block-btn.batch-just-blocked {
            animation: batchBlockedFade 0.4s ease;
        }
        /* 拉黑日志页专用样式 */
        .douyin-block-log-list::-webkit-scrollbar { width: 6px; }
        .douyin-block-log-list::-webkit-scrollbar-track { background: #1a1a1a; }
        .douyin-block-log-list::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
        .douyin-block-log-list::-webkit-scrollbar-thumb:hover { background: #666; }
        .douyin-block-log-item a:hover { color: #ccc !important; text-decoration: underline !important; }
        .log-remove-btn:hover { background: #333 !important; color: #fff !important; border-color: #888 !important; }
        .log-unblock-btn:hover { background: #333 !important; color: #fff !important; border-color: #888 !important; }
        .log-unblock-btn:disabled { opacity: 0.5; cursor: not-allowed !important; }
        /* 屏蔽词输入框聚焦样式 */
        #block-words-input:focus { outline: none; border-color: #5a5a5a; }
        /* 弹幕拉黑按钮 - 使用更高的特异性 */
        /* 弹幕拉黑按钮 - 最高优先级 */
        div.jnuqoLJD > div.Jv2QcCOl > div.douyin-danmu-block-btn,
        div.jnuqoLJD > div.douyin-danmu-block-btn,
        div.Jv2QcCOl > div.douyin-danmu-block-btn,
        .jnuqoLJD .douyin-danmu-block-btn,
        .douyin-danmu-block-btn {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            padding: 2px 4px !important;
            border-radius: 4px !important;
            background: rgba(0,0,0,0.6) !important;
            transition: all 0.2s ease !important;
            margin: 0 4px !important;
            vertical-align: middle !important;
            line-height: 1 !important;
            pointer-events: auto !important;
            position: relative !important;
            z-index: 9999 !important;
            border: 1px solid rgba(255,68,68,0.5) !important;
            opacity: 1 !important;
            visibility: visible !important;
            min-width: 20px !important;
            min-height: 20px !important;
        }
        /* 弹幕按钮悬停效果 */
        div.jnuqoLJD > div.Jv2QcCOl > div.douyin-danmu-block-btn:hover,
        div.jnuqoLJD > div.douyin-danmu-block-btn:hover,
        div.Jv2QcCOl > div.douyin-danmu-block-btn:hover,
        .jnuqoLJD .douyin-danmu-block-btn:hover,
        .douyin-danmu-block-btn:hover {
            background: rgba(255,68,68,0.9) !important;
            transform: scale(1.2) !important;
            border-color: #ff4444 !important;
            opacity: 1 !important;
        }
        /* 弹幕按钮SVG */
        div.jnuqoLJD > div.Jv2QcCOl > div.douyin-danmu-block-btn svg,
        div.jnuqoLJD > div.douyin-danmu-block-btn svg,
        div.Jv2QcCOl > div.douyin-danmu-block-btn svg,
        .jnuqoLJD .douyin-danmu-block-btn svg,
        .douyin-danmu-block-btn svg {
            display: block !important;
            pointer-events: none !important;
        }
        /* 已拉黑状态的弹幕按钮 */
        div.jnuqoLJD > div.Jv2QcCOl > div.douyin-danmu-block-btn[data-blocked="true"],
        div.jnuqoLJD > div.douyin-danmu-block-btn[data-blocked="true"],
        div.Jv2QcCOl > div.douyin-danmu-block-btn[data-blocked="true"],
        .jnuqoLJD .douyin-danmu-block-btn[data-blocked="true"] {
            opacity: 0.5 !important;
        }
        /* 免责协议弹窗样式 */
        .douyin-disclaimer-overlay {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            background: rgba(0, 0, 0, 0.85) !important;
            z-index: 2147483647 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        }
        .douyin-disclaimer-panel {
            background: #1a1a1a !important;
            border-radius: 16px !important;
            padding: 28px !important;
            max-width: 480px !important;
            width: 90% !important;
            color: #fff !important;
            box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5) !important;
            border: 1px solid #333 !important;
            max-height: 85vh !important;
            overflow-y: auto !important;
        }
        .douyin-disclaimer-title {
            font-size: 20px;
            font-weight: 700;
            margin-bottom: 20px;
            text-align: center;
            color: #fe2c55;
        }
        .douyin-disclaimer-content {
            font-size: 14px;
            line-height: 1.8;
            color: #ddd;
            margin-bottom: 24px;
        }
        .douyin-disclaimer-content p {
            margin-bottom: 12px;
        }
        .douyin-disclaimer-content .highlight {
            color: #fe2c55;
            font-weight: 600;
        }
        .douyin-disclaimer-content .safe {
            color: #4ade80;
            font-weight: 600;
        }
        .douyin-disclaimer-buttons {
            display: flex;
            gap: 12px;
        }
        .douyin-disclaimer-btn {
            flex: 1;
            padding: 14px 20px;
            border: none;
            border-radius: 10px;
            font-size: 15px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
        }
        .douyin-disclaimer-btn-agree {
            background: #fe2c55;
            color: #fff;
        }
        .douyin-disclaimer-btn-agree:hover {
            background: #e6254b;
        }
        .douyin-disclaimer-btn-disagree {
            background: #2a2a2a;
            color: #888;
            border: 1px solid #444;
        }
        .douyin-disclaimer-btn-disagree:hover {
            background: #333;
            color: #fff;
        }
        .douyin-disclaimer-warning {
            background: rgba(254, 44, 85, 0.1);
            border-left: 3px solid #fe2c55;
            padding: 12px 16px;
            margin: 16px 0;
            border-radius: 0 8px 8px 0;
            font-size: 13px;
            color: #ff6b7a;
        }
        .douyin-disclaimer-panel {
            background: #1a1a1a !important;
            border-radius: 16px !important;
            max-width: 520px !important;
            width: 90% !important;
            color: #fff !important;
            box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5) !important;
            border: 1px solid #333 !important;
            max-height: 90vh !important;
            display: flex !important;
            flex-direction: column !important;
            overflow: hidden !important;
        }
        .douyin-disclaimer-header {
            padding: 20px 24px 16px;
            border-bottom: 1px solid #333;
            flex-shrink: 0;
        }
        .douyin-disclaimer-scroll-area {
            flex: 1;
            overflow-y: auto;
            padding: 20px 24px;
            max-height: 50vh;
        }
        .douyin-disclaimer-scroll-area::-webkit-scrollbar {
            width: 6px;
        }
        .douyin-disclaimer-scroll-area::-webkit-scrollbar-track {
            background: #1a1a1a;
        }
        .douyin-disclaimer-scroll-area::-webkit-scrollbar-thumb {
            background: #444;
            border-radius: 3px;
        }
        .douyin-disclaimer-scroll-area::-webkit-scrollbar-thumb:hover {
            background: #555;
        }
        .douyin-disclaimer-footer {
            padding: 16px 24px 20px;
            border-top: 1px solid #333;
            background: #1a1a1a;
            flex-shrink: 0;
        }
        .douyin-disclaimer-footer-text {
            font-size: 11px;
            color: #888;
            text-align: center;
            margin-bottom: 12px;
            line-height: 1.5;
        }
        /* 设置面板标签页样式 */
        .douyin-block-settings-tabs {
            display: flex;
            gap: 8px;
            margin-bottom: 16px;
            border-bottom: 1px solid #333;
            padding-bottom: 12px;
        }
        .douyin-block-settings-tab {
            padding: 8px 16px;
            background: transparent;
            border: none;
            color: #888;
            font-size: 14px;
            cursor: pointer;
            border-radius: 6px;
            transition: all 0.2s;
        }
        .douyin-block-settings-tab:hover {
            color: #fff;
            background: #2a2a2a;
        }
        .douyin-block-settings-tab.active {
            color: #fe2c55;
            background: rgba(254, 44, 85, 0.1);
            font-weight: 600;
        }
        .douyin-block-settings-tab-content {
            display: none;
        }
        .douyin-block-settings-tab-content.active {
            display: block;
        }
        /* 关于页面样式 */
        .douyin-about-section {
            margin-bottom: 20px;
        }
        .douyin-about-section-title {
            font-size: 13px;
            color: #888;
            margin-bottom: 12px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .douyin-about-author-card {
            display: flex;
            align-items: center;
            gap: 16px;
            background: #252525;
            padding: 16px;
            border-radius: 12px;
            margin-bottom: 16px;
        }
        .douyin-about-avatar {
            width: 64px;
            height: 64px;
            border-radius: 50%;
            border: 2px solid #fe2c55;
            object-fit: cover;
        }
        .douyin-about-author-info {
            flex: 1;
        }
        .douyin-about-author-name {
            font-size: 18px;
            font-weight: 700;
            color: #fff;
            margin-bottom: 4px;
        }
        .douyin-about-author-role {
            font-size: 13px;
            color: #fe2c55;
        }
        .douyin-about-info-item {
            display: flex;
            align-items: flex-start;
            gap: 12px;
            padding: 12px 0;
            border-bottom: 1px solid #333;
        }
        .douyin-about-info-item:last-child {
            border-bottom: none;
        }
        .douyin-about-info-icon {
            width: 36px;
            height: 36px;
            background: #2a2a2a;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            flex-shrink: 0;
        }
        .douyin-about-info-content {
            flex: 1;
        }
        .douyin-about-info-label {
            font-size: 12px;
            color: #888;
            margin-bottom: 2px;
        }
        .douyin-about-info-value {
            font-size: 14px;
            color: #fff;
            word-break: break-all;
        }
        .douyin-about-info-value a {
            color: #fe2c55;
            text-decoration: none;
        }
        .douyin-about-info-value a:hover {
            text-decoration: underline;
        }
        .douyin-about-links {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
        }
        .douyin-about-link-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 14px;
            background: #2a2a2a;
            border: 1px solid #444;
            border-radius: 8px;
            color: #fff;
            font-size: 13px;
            text-decoration: none;
            transition: all 0.2s;
        }
        .douyin-about-link-btn:hover {
            background: #333;
            border-color: #fe2c55;
            color: #fe2c55;
        }
        .douyin-about-version-badge {
            display: inline-block;
            background: rgba(254, 44, 85, 0.15);
            color: #fe2c55;
            padding: 4px 10px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
        }
    `);

    // ==================== 拦截弹幕接口 ====================
    // 存储弹幕用户信息，用于后续按钮创建
    const danmakuUserMap = new Map();

    // 拦截 XMLHttpRequest
    const originalXhrOpen = XMLHttpRequest.prototype.open;
    const originalXhrSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function(method, url, ...args) {
        this._url = url;
        return originalXhrOpen.call(this, method, url, ...args);
    };

    XMLHttpRequest.prototype.send = function(...args) {
        const url = this._url || '';

        // 拦截弹幕接口
        if (url.includes('/aweme/v1/web/danmaku/') || url.includes('danmaku/get')) {
            console.log('[抖音一键拉黑] 拦截到弹幕请求:', url);

            const originalOnReadyStateChange = this.onreadystatechange;
            this.onreadystatechange = function() {
                if (this.readyState === 4 && this.status === 200) {
                    try {
                        const response = JSON.parse(this.responseText);
                        if (response.danmaku_list || response.data) {
                            const danmakuList = response.danmaku_list || response.data || [];
                            console.log('[抖音一键拉黑] 获取到弹幕数据:', danmakuList.length, '条');

                            // 存储弹幕用户信息
                            danmakuList.forEach(item => {
                                if (item.user_id) {
                                    danmakuUserMap.set(item.danmaku_id || item.id, {
                                        userId: item.user_id,
                                        secUid: item.sec_uid || item.user_sec_id,
                                        nickname: item.user_nickname || item.nickname,
                                        text: item.content || item.text
                                    });
                                }
                            });

                            // 延迟处理弹幕DOM
                            setTimeout(() => {
                                processAllDanmu();
                                processDanmakuDataListForBlockWord();
                            }, 100);
                        }
                    } catch (e) {
                        console.warn('[抖音一键拉黑] 解析弹幕响应失败:', e);
                    }
                }
                if (originalOnReadyStateChange) {
                    originalOnReadyStateChange.call(this);
                }
            };
        }

        return originalXhrSend.call(this, ...args);
    };

    // 拦截 fetch API
    const originalFetch = window.fetch;
    window.fetch = async function(url, ...args) {
        const urlStr = url.toString ? url.toString() : url;

        const response = await originalFetch.call(this, url, ...args);

        // 拦截弹幕接口
        if (urlStr.includes('/aweme/v1/web/danmaku/') || urlStr.includes('danmaku/get')) {
            console.log('[抖音一键拉黑] 拦截到 fetch 弹幕请求:', urlStr);

            // 克隆响应以便读取
            const clonedResponse = response.clone();
            clonedResponse.json().then(data => {
                if (data.danmaku_list || data.data) {
                    const danmakuList = data.danmaku_list || data.data || [];
                    console.log('[抖音一键拉黑] fetch 获取到弹幕数据:', danmakuList.length, '条');

                    // 存储弹幕用户信息
                    danmakuList.forEach(item => {
                        if (item.user_id) {
                            danmakuUserMap.set(item.danmaku_id || item.id, {
                                userId: item.user_id,
                                secUid: item.sec_uid || item.user_sec_id,
                                nickname: item.user_nickname || item.nickname,
                                text: item.content || item.text
                            });
                        }
                    });

                    // 延迟处理弹幕DOM
                    setTimeout(() => {
                        processAllDanmu();
                        processDanmakuDataListForBlockWord();
                    }, 100);
                }
            }).catch(e => {
                console.warn('[抖音一键拉黑] 解析 fetch 弹幕响应失败:', e);
            });
        }

        return response;
    };

    // 显示提示
    function showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'douyin-block-toast';
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2000);
    }

    // ==================== 免责协议 ====================
    const DISCLAIMER_KEY = 'douyin-block-disclaimer-agreed';
    let userAgreedDisclaimer = false;

    // 检查用户是否已同意免责协议
    function checkDisclaimerAgreed() {
        try {
            return localStorage.getItem(DISCLAIMER_KEY) === 'true';
        } catch (e) {
            return false;
        }
    }

    // 显示免责协议弹窗
    function showDisclaimerDialog() {
        // 如果已经同意，直接返回
        if (checkDisclaimerAgreed()) {
            userAgreedDisclaimer = true;
            return true;
        }

        // 如果弹窗已存在，不再重复创建
        if (document.querySelector('.douyin-disclaimer-overlay')) {
            return false;
        }

        const overlay = document.createElement('div');
        overlay.className = 'douyin-disclaimer-overlay';
        overlay.innerHTML = `
            <div class="douyin-disclaimer-panel">
                <div class="douyin-disclaimer-header">
                    <div class="douyin-disclaimer-title">使用免责声明及用户协议</div>
                </div>
                <div class="douyin-disclaimer-scroll-area">
                    <div class="douyin-disclaimer-content">
                        <p>欢迎使用「抖音一键拉黑」插件！本插件是一款开源的浏览器扩展工具，旨在帮助用户更高效地管理抖音社交体验。在使用前，请您仔细阅读并充分理解以下条款：</p>

                        <p><span class="highlight">一、功能说明与使用限制</span><br>
                        1.1 本插件通过调用抖音开放平台公开接口实现用户拉黑/解除拉黑功能，所有操作均需要您已登录抖音账号并拥有相应权限。<br>
                        1.2 插件提供的批量拉黑、关键词自动拉黑等功能仅供个人合理使用，不得用于任何违法违规目的。<br>
                        1.3 您理解并同意，抖音平台可能随时调整其接口策略，这可能导致插件部分或全部功能暂时或永久失效。</p>

                        <p><span class="highlight">二、风险提示与责任承担</span><br>
                        2.1 <strong>账号风控风险：</strong>高频操作（包括但不限于批量拉黑、快速切换操作）可能导致您的抖音账号触发平台风控机制，后果包括但不限于：操作频率限制、功能暂时封禁、账号短期或长期限制使用等。<br>
                        2.2 <strong>数据安全风险：</strong>尽管本插件已采取安全措施，但其他非本插件的脚本任无法阻止获取，请不要加载其他恶意插件<br>
                        2.3 <strong>责任承担：</strong>使用本插件进行的所有操作均由您自行承担全部风险和责任。因使用本插件导致的任何账号问题、数据丢失、功能受限、经济损失或其他直接或间接损失，插件作者及相关贡献者不承担任何法律责任。</p>

                        <p><span class="highlight">三、隐私保护与数据安全</span><br>
                        3.1 <span class="safe">本插件完全在您的浏览器本地运行，不会收集、存储或传输您的任何个人信息</span>，包括但不限于：账号密码、Cookie、Token、浏览记录、操作日志、个人资料等。<br>
                        3.2 插件代码完全开源透明，您可以通过下方提供的仓库地址查看完整源代码，自行验证数据安全性。<br>
                        3.3 插件产生的所有数据（如设置项、屏蔽词列表、拉黑记录）均保存在您的浏览器本地存储中，作者无法访问。</p>

                        <p><span class="highlight">四、知识产权与开源协议</span><br>
                        4.1 本插件基于 MIT 协议开源，您可以自由使用、修改、分发，但必须遵守 MIT 协议的相关条款。<br>
                        4.2 插件版权归作者 Lun. 所有，保留一切权利。<br>
                        4.3 本插件与抖音官方无关，不代表抖音官方立场。</p>

                        <p><span class="highlight">五、使用建议与最佳实践</span><br>
                        5.1 建议合理控制操作频率，批量拉黑时建议将并发数量设置在 5-10 之间。<br>
                        5.2 建议开启"批量拉黑后拉黑视频作者"功能前三思，避免误操作。<br>
                        5.3 定期检查插件更新，以获取功能改进和问题修复。<br>
                        5.4 如遇账号异常，请联系抖音官方客服。</p>

                        <div class="douyin-disclaimer-warning">
                            <strong>重要提示：</strong>本插件仅供学习交流和技术研究使用。请遵守抖音平台用户协议及相关法律法规，理性使用，文明上网。因违规使用本插件造成的一切后果由使用者自行承担。
                        </div>
                    </div>
                </div>
                <div class="douyin-disclaimer-footer">
                    <div class="douyin-disclaimer-footer-text">
                        点击"同意并继续使用"即表示您已充分阅读、完全理解并自愿接受上述所有条款。如您不同意本协议的任何条款，请点击"不同意"关闭弹窗，插件功能将不会启用。如您未满 18 周岁，请在监护人指导下使用本插件。
                    </div>
                    <div class="douyin-disclaimer-buttons">
                        <button class="douyin-disclaimer-btn douyin-disclaimer-btn-disagree" id="disclaimer-disagree">不同意</button>
                        <button class="douyin-disclaimer-btn douyin-disclaimer-btn-agree" id="disclaimer-agree">同意并继续使用</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        // 绑定按钮事件
        const agreeBtn = overlay.querySelector('#disclaimer-agree');
        const disagreeBtn = overlay.querySelector('#disclaimer-disagree');

        agreeBtn.addEventListener('click', () => {
            try {
                localStorage.setItem(DISCLAIMER_KEY, 'true');
            } catch (e) {}
            userAgreedDisclaimer = true;
            overlay.remove();
            // 同意后立即初始化
            init();
            observeNewVideos();
            setupUrlChangeListener();
            showToast('感谢您的信任，插件已启用');
        });

        disagreeBtn.addEventListener('click', () => {
            overlay.remove();
            userAgreedDisclaimer = false;
            showToast('您已拒绝免责声明，插件功能未启用');
            // 下次加载页面时还会询问
        });

        return false;
    }

    // ==================== 页面内存数据结构取用户（React Fiber awemeInfo） ====================
    // 抖音前端把当前渲染卡片的完整数据存在 React Fiber 的 props.awemeInfo 里（与 DOM 结构解耦）。
    // 该数据属于"当前这张卡片"，不会像接口那样预加载后面的视频，也不依赖头像 URL 解析，
    // 从而避免"拉黑上一条视频作者"和"直播间id转用户id兼容性"问题。

    // 从任意 DOM 元素出发，沿 React Fiber 向上查找最近的 awemeInfo 数据
    function findAwemeInfoInFiber(startEl, expectedAwemeId) {
        if (!startEl || typeof startEl !== 'object') return null;
        const fiberKey = Object.keys(startEl).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
        if (!fiberKey) return null;
        let node = startEl[fiberKey];
        let depth = 0;
        while (node && depth < 60) {
            try {
                const props = node.memoizedProps || node.pendingProps || {};
                if (props.awemeInfo && props.awemeInfo.awemeId) {
                    // 若提供期望的 aweme_id，则交叉校验，避免取到其它卡片的遗留数据
                    if (!expectedAwemeId || String(props.awemeInfo.awemeId) === String(expectedAwemeId)) {
                        return props.awemeInfo;
                    }
                }
            } catch (e) {}
            node = node.return;
            depth++;
        }
        return null;
    }

    // 从 awemeInfo 提取作者信息（统一结构）
    function getAuthorInfoFromAwemeInfo(awemeInfo) {
        if (!awemeInfo) return null;
        const author = awemeInfo.authorInfo || {};
        const secUid = author.secUid || author.sec_uid || null;
        if (!secUid) return null;
        const avatarThumb = author.avatarThumb || {};
        return {
            secUid: secUid,
            userId: author.uid || awemeInfo.authorUserId || null,
            nickname: author.nickname || awemeInfo.name || null,
            avatar: (avatarThumb.url_list && avatarThumb.url_list[0]) || null,
            awemeId: awemeInfo.awemeId || null,
            isLiveCard: !!(author.roomIdStr || author.roomId || author.roomData || awemeInfo.awemeType === 5),
            liveRoomId: author.roomIdStr || author.roomId || null,
            source: 'fiber-awemeInfo'
        };
    }

    // 从容器/锚点获取当前卡片作者信息（Fiber awemeInfo 优先，不依赖 DOM 结构）
    function getAuthorInfoFromFiber(startEl) {
        if (!startEl) return null;

        // 期望的 aweme_id：优先从 DOM 的 data-e2e-aweme-id 或链接的 aweme_id= 参数获取，用于交叉校验
        let expectedAwemeId = null;
        try {
            const scope = (startEl.querySelector && startEl.querySelector('[data-e2e-aweme-id]')) || startEl;
            const aidAttr = scope.getAttribute && scope.getAttribute('data-e2e-aweme-id');
            if (aidAttr) {
                expectedAwemeId = aidAttr;
            } else {
                const link = startEl.querySelector ? startEl.querySelector('a[href*="aweme_id="]') : null;
                if (link) {
                    const m = (link.getAttribute('href') || '').match(/aweme_id=(\d+)/);
                    if (m) expectedAwemeId = m[1];
                }
            }
        } catch (e) {}

        // 候选起点：容器自身 + 向上若干层 + 容器内常见锚点
        const candidates = [];
        let el = startEl;
        for (let i = 0; i < 6 && el; i++) {
            candidates.push(el);
            el = el.parentElement;
        }
        if (startEl.querySelector) {
            const anchor = startEl.querySelector('[data-e2e-aweme-id], [data-e2e="video-info"], [data-e2e="detail-video-info"], [data-e2e="feed-item"], [data-e2e="video-detail"]');
            if (anchor && !candidates.includes(anchor)) candidates.push(anchor);
        }

        for (const cand of candidates) {
            const awemeInfo = findAwemeInfoInFiber(cand, expectedAwemeId);
            if (awemeInfo) {
                const info = getAuthorInfoFromAwemeInfo(awemeInfo);
                if (info && info.secUid) {
                    console.log('[抖音一键拉黑] 从Fiber awemeInfo获取到作者信息:', info);
                    return info;
                }
            }
        }
        return null;
    }

    // 从按钮所在容器获取视频作者信息 - 增强版（360浏览器兼容性优化）
    function getVideoAuthorInfoFromContainer(container) {
        console.log('[抖音一键拉黑] 开始从容器获取视频作者信息...');

        // 新方案：优先从页面内存数据（React Fiber awemeInfo）获取，不依赖头像URL/DOM结构
        // 普通卡片与直播卡片统一在此取 secUid（直播卡片 authorInfo 直接含 secUid）
        try {
            const fiberInfo = getAuthorInfoFromFiber(container);
            if (fiberInfo && fiberInfo.secUid) {
                console.log('[抖音一键拉黑] 通过Fiber awemeInfo获取到作者信息:', fiberInfo);
                return fiberInfo;
            }
        } catch (e) {
            console.warn('[抖音一键拉黑] Fiber获取作者信息失败，走DOM兜底:', e);
        }

        // 检测是否是直播卡片
        const liveRoomId = container.getAttribute('data-live-room-id');
        if (liveRoomId) {
            console.log('[抖音一键拉黑] 检测到直播卡片，room_id:', liveRoomId);

            // 搜索范围：从容器向上遍历到 feed-item 级别
            const searchRoots = [container];
            let ancestor = container.parentElement;
            for (let i = 0; i < 10 && ancestor; i++) {
                searchRoots.push(ancestor);
                if (ancestor.hasAttribute('data-e2e') && ancestor.getAttribute('data-e2e') === 'feed-item') {
                    break;
                }
                ancestor = ancestor.parentElement;
            }

            // 在多层容器中搜索 user 链接
            for (const root of searchRoots) {
                const userLink = root.querySelector('a[href*="/user/MS4wLj"]');
                if (userLink) {
                    const href = userLink.getAttribute('href') || '';
                    const secUidMatch = href.match(/MS4wLj[A-Za-z0-9_\-]{15,}/);
                    if (secUidMatch) {
                        console.log('[抖音一键拉黑] 从直播卡片user链接提取到sec_uid:', secUidMatch[0]);
                        return { isLiveCard: true, liveRoomId: liveRoomId, secUid: secUidMatch[0] };
                    }
                }
            }

            // 尝试更宽泛的搜索：查找任何包含 MS4wLj 的链接
            for (const root of searchRoots) {
                const allLinks = root.querySelectorAll('a');
                for (const link of allLinks) {
                    const href = link.getAttribute('href') || '';
                    const secUidMatch = href.match(/MS4wLj[A-Za-z0-9_\-]{15,}/);
                    if (secUidMatch) {
                        console.log('[抖音一键拉黑] 从直播卡片遍历链接提取到sec_uid:', secUidMatch[0]);
                        return { isLiveCard: true, liveRoomId: liveRoomId, secUid: secUidMatch[0] };
                    }
                }
            }

            console.log('[抖音一键拉黑] 直播卡片无法从DOM提取sec_uid，将依赖API');
            return { isLiveCard: true, liveRoomId: liveRoomId, secUid: null };
        }

        // 第一层：标准用户链接选择器
        let authorLink = container.querySelector('a[href*="/user/"]');
        let foundMethod = '标准选择器';

        // 第二层：如果没找到，尝试直播头像框结构中的链接
        if (!authorLink) {
            const liveAvatarWrapper = container.querySelector('.HptCz35d');
            if (liveAvatarWrapper) {
                authorLink = liveAvatarWrapper.querySelector('a[href*="/user/"]');
                if (authorLink) foundMethod = '直播头像框';

                // 如果还是没找到，尝试查找任何包含 user 链接的 a 标签
                if (!authorLink) {
                    const allLinks = liveAvatarWrapper.querySelectorAll('a');
                    for (const link of allLinks) {
                        const href = link.getAttribute('href') || '';
                        if (href.includes('/user/') || href.includes('MS4wLj')) {
                            authorLink = link;
                            foundMethod = '直播头像框内遍历';
                            break;
                        }
                    }
                }
            }
        }

        // 第三层：通过头像图片查找用户链接
        if (!authorLink) {
            const avatarSelectors = [
                'img[src*="douyinpic.com"]',
                'img[alt*="头像"]',
                '[class*="avatar"] img',
                '.semi-avatar img'
            ];

            for (const selector of avatarSelectors) {
                const avatarImg = container.querySelector(selector);
                if (avatarImg) {
                    // 向上查找包含用户链接的父元素
                    let parent = avatarImg.parentElement;
                    for (let i = 0; i < 5 && parent; i++) {
                        const link = parent.querySelector('a[href*="/user/"]');
                        if (link) {
                            authorLink = link;
                            foundMethod = '头像图片关联';
                            break;
                        }
                        parent = parent.parentElement;
                    }
                    if (authorLink) break;
                }
            }
        }

        // 第四层：遍历容器内所有链接
        if (!authorLink) {
            const allLinks = container.querySelectorAll('a');
            for (const link of allLinks) {
                const href = link.getAttribute('href') || '';
                if (href.includes('/user/') || href.includes('MS4wLj')) {
                    authorLink = link;
                    foundMethod = '容器内遍历';
                    break;
                }
            }
        }

        // 第五层：从data属性获取
        if (!authorLink) {
            const dataSecUid = container.getAttribute('data-sec-uid') ||
                              container.getAttribute('data-user-sec-uid');
            if (dataSecUid && dataSecUid.includes('MS4wLj')) {
                console.log('[抖音一键拉黑] 从容器data属性获取到secUid:', dataSecUid);
                return { secUid: dataSecUid };
            }

            // 查找子元素中的data属性
            const elementsWithData = container.querySelectorAll('[data-sec-uid], [data-user-sec-uid]');
            for (const el of elementsWithData) {
                const secUid = el.getAttribute('data-sec-uid') || el.getAttribute('data-user-sec-uid');
                if (secUid && secUid.includes('MS4wLj')) {
                    console.log('[抖音一键拉黑] 从子元素data属性获取到secUid:', secUid);
                    return { secUid: secUid };
                }
            }
        }

        // 处理找到的用户链接
        if (authorLink) {
            const href = authorLink.getAttribute('href') || '';
            console.log('[抖音一键拉黑] 找到用户链接，方式:', foundMethod, 'href:', href);

            // 尝试多种方式提取secUid
            let secUid = null;

            // 方式1：标准匹配
            const match = href.match(/\/user\/([^?\s]+)/);
            if (match) {
                secUid = match[1];
            }

            // 方式2：直接匹配MS4wLj
            if (!secUid) {
                const msMatch = href.match(/(MS4wLj[A-Za-z0-9_-]+)/);
                if (msMatch) {
                    secUid = msMatch[1];
                }
            }

            if (secUid) {
                const result = { secUid: secUid };

                // 尝试获取userId
                const uidMatch = href.match(/uid=(\d+)/);
                if (uidMatch) {
                    result.userId = uidMatch[1];
                }

                // 从data属性获取
                const userIdAttr = container.querySelector('[data-user-id]');
                if (userIdAttr) {
                    result.userId = userIdAttr.getAttribute('data-user-id');
                }

                // 从当前元素获取
                if (!result.userId) {
                    result.userId = container.getAttribute('data-user-id');
                }

                // 遍历获取
                if (!result.userId) {
                    const allElements = container.querySelectorAll('*');
                    for (const el of allElements) {
                        const dataUid = el.getAttribute('data-uid');
                        if (dataUid) {
                            result.userId = dataUid;
                            break;
                        }
                        const dataUserId = el.getAttribute('data-user-id');
                        if (dataUserId && !result.userId) {
                            result.userId = dataUserId;
                            break;
                        }
                    }
                }

                console.log('[抖音拉黑] 用户信息:', result, '获取方式:', foundMethod);
                return result;
            }
        }
        return null;
    }

    // 从视频详情页面获取作者信息
    function getAuthorInfoFromVideoDetailPage() {
        const win = unsafeWindow || window;

        // 新方案：优先从页面内存数据（React Fiber awemeInfo）获取当前视频作者。
        // 详情页 [data-e2e="detail-video-info"] 带 data-e2e-aweme-id（当前视频ID），
        // 通过 Fiber 定位到当前视频的 awemeInfo，避免 querySelector 取到推荐视频作者
        try {
            const detailAnchor = document.querySelector('[data-e2e="detail-video-info"], [data-e2e="video-detail"], [data-e2e="player-container"]');
            if (detailAnchor) {
                const fiberInfo = getAuthorInfoFromFiber(detailAnchor);
                if (fiberInfo && fiberInfo.secUid) {
                    console.log('[抖音一键拉黑] 详情页通过Fiber awemeInfo获取到作者信息:', fiberInfo);
                    return fiberInfo;
                }
            }
        } catch (e) {
            console.warn('[抖音一键拉黑] 详情页Fiber获取作者信息失败，走DOM兜底:', e);
        }

        if (win.__SSR_DATA__ && win.__SSR_DATA__.user) {
            const user = win.__SSR_DATA__.user;
            if (user.sec_uid) {
                return {
                    secUid: user.sec_uid,
                    userId: user.uid || user.user_id
                };
            }
        }

        const userLinks = document.querySelectorAll('a[href*="/user/MS4wLj"]');
        if (userLinks.length > 0) {
            const href = userLinks[0].getAttribute('href');
            const match = href.match(/\/user\/([^?]+)/);
            if (match) {
                return { secUid: match[1] };
            }
        }

        const authorElements = document.querySelectorAll('[data-sec-uid], [data-author-sec-uid]');
        for (const el of authorElements) {
            const secUid = el.getAttribute('data-sec-uid') || el.getAttribute('data-author-sec-uid');
            if (secUid) {
                return {
                    secUid: secUid,
                    userId: el.getAttribute('data-user-id') || el.getAttribute('data-uid')
                };
            }
        }

        return null;
    }

    // 判断是否是视频详情页面
    function isVideoDetailPage() {
        return window.location.pathname.startsWith('/video/');
    }

    // 判断是否是直播间页面
    function isLiveStreamPage() {
        return window.location.hostname === 'live.douyin.com';
    }

    // 从直播间主播信息侧边栏获取主播信息
    async function getLiveStreamHostFromSidePanel() {
        const win = unsafeWindow || window;
        const pageUrl = window.location.href;

        // 尝试从页面获取 sec_anchor_id
        let secAnchorId = null;
        let anchorId = null;

        // 1. 先从 URL 获取 anchor_id
        const anchorIdMatch = pageUrl.match(/anchor_id=(\d+)/);
        if (anchorIdMatch) {
            anchorId = anchorIdMatch[1];
        }

        // 2. 尝试从 iframe 获取 sec_anchor_id
        const iframes = document.querySelectorAll('iframe');
        for (const iframe of iframes) {
            try {
                const iframeSrc = iframe.src || '';
                const match = iframeSrc.match(/sec_anchor_id=([^&\s]+)/);
                if (match) {
                    secAnchorId = match[1];
                    break;
                }
            } catch (e) {}
        }

        // 3. 尝试从 script 标签获取 sec_anchor_id
        if (!secAnchorId) {
            const scripts = document.querySelectorAll('script');
            for (const script of scripts) {
                try {
                    const content = script.textContent || '';
                    const match = content.match(/sec_anchor_id["\s:]+["']?([^"'&\s\\]+)/);
                    if (match) {
                        secAnchorId = match[1];
                        break;
                    }
                } catch (e) {}
            }
        }

        // 方式0: 尝试使用 API 获取主播信息
        if (anchorId) {
            try {
                let profileUrl = `https://live.douyin.com/webcast/user/profile/?aid=6383&app_name=douyin_web&live_id=1&device_platform=web&language=zh-CN&enter_from=web_live&cookie_enabled=true&screen_width=${window.screen.width}&screen_height=${window.screen.height}&browser_language=${navigator.language||'zh-CN'}&browser_platform=${navigator.platform||'Win32'}&browser_name=${(()=>{const ua=navigator.userAgent;return ua.includes('Edg/')?'Edge':ua.includes('OPR/')||ua.includes('Opera')?'Opera':ua.includes('Chrome/')?'Chrome':ua.includes('Safari/')?'Safari':ua.includes('Firefox/')?'Firefox':'Chrome'})()}&browser_version=${getBrowserVersion()}&os_name=${(()=>{const ua=navigator.userAgent;return ua.includes('Windows')?'Windows':ua.includes('Mac OS')||ua.includes('Macintosh')?'Mac':ua.includes('Linux')?'Linux':'Windows'})()}&os_version=${(()=>{const ua=navigator.userAgent;const wm=ua.match(/Windows NT (\d+\.\d+)/);if(wm)return parseFloat(wm[1])>10?'11':'10';const mm=ua.match(/Mac OS X (\d+[._]\d+)/);if(mm)return mm[1].replace(/_/g,'.');return'10'})()}&anchor_id=${anchorId}&click_source=pc_pc_comment_user&msToken=${generateMsToken()}`;

                if (secAnchorId) {
                    profileUrl += `&sec_anchor_id=${secAnchorId}`;
                }

                const response = await fetch(profileUrl, {
                    method: 'GET',
                    headers: {
                        'Accept': 'application/json, text/plain, */*',
                        'Accept-Language': navigator.language || 'zh-CN',
                        'Referer': pageUrl
                    },
                    credentials: 'include'
                });

                if (response.ok) {
                    const data = JSON.parse(await response.text());
                    if (data.status_code && data.status_code !== 0) {
                    } else if (data.data && data.data.user_profile && data.data.user_profile.base_info) {
                        const baseInfo = data.data.user_profile.base_info;
                        return {
                            secUid: baseInfo.sec_uid,
                            nickname: baseInfo.nickname || '主播'
                        };
                    }
                }
            } catch (e) {}
        }

        // 方式1: 尝试从 __INITIAL_STATE__ 获取
        if (win.__INITIAL_STATE__ && win.__INITIAL_STATE__.room) {
            const room = win.__INITIAL_STATE__.room;
            if (room.owner) {
                return {
                    secUid: room.owner.sec_uid || room.owner.secUid,
                    nickname: room.owner.nickname || room.owner.short_id || '主播'
                };
            }
            if (room.anchor) {
                return {
                    secUid: room.anchor.sec_uid || room.anchor.secUid,
                    nickname: room.anchor.nickname || room.anchor.short_id || '主播'
                };
            }
        }

        // 方式2: 尝试从页面 script 标签获取
        const allScripts = document.querySelectorAll('script');
        for (const script of allScripts) {
            const content = script.textContent;
            if (content && (content.includes('sec_anchor_id') || content.includes('secUid') || content.includes('MS4wLj'))) {
                const match = content.match(/secUid["\s:]+["']?([^"'&\s]+)/);
                if (match) {
                    return {
                        secUid: match[1],
                        nickname: '主播'
                    };
                }
            }
        }

        // 方式3: 尝试从 meta 标签获取
        const metaTags = document.querySelectorAll('meta');
        for (const meta of metaTags) {
            const content = meta.content;
            if (content && content.includes('MS4wLj')) {
                const match = content.match(/MS4wLj[A-Za-z0-9_-]+/);
                if (match) {
                    return {
                        secUid: match[0],
                        nickname: '主播'
                    };
                }
            }
        }

        // 方式4: 尝试从 URL 参数获取
        const urlMatch = pageUrl.match(/sec_anchor_id=([^&\s]+)/);
        if (urlMatch) {
            return {
                secUid: urlMatch[1],
                nickname: '主播'
            };
        }

        return null;
    }

    // 从推荐页直播间播放器获取主播信息
    function getLiveStreamHostInfo() {
        // 查找直播间播放器容器
        const playerContainer = document.querySelector('.douyin-player-controls');
        if (!playerContainer) return null;

        // 尝试从页面数据获取主播信息
        const win = unsafeWindow || window;

        // 尝试从 __INITIAL_STATE__ 获取
        if (win.__INITIAL_STATE__ && win.__INITIAL_STATE__.room && win.__INITIAL_STATE__.room.owner) {
            const owner = win.__INITIAL_STATE__.room.owner;
            return {
                secUid: owner.sec_uid || owner.secUid,
                userId: owner.uid || owner.user_id
            };
        }

        // 尝试从 data-* 属性获取
        const playerEl = document.querySelector('[data-room-id]') || document.querySelector('[data-anchor-sec-uid]');
        if (playerEl) {
            return {
                secUid: playerEl.dataset.anchorSecUid || playerEl.dataset.secUid,
                userId: playerEl.dataset.anchorUid || playerEl.dataset.uid
            };
        }

        return null;
    }

    // ========== 直播间评论用户ID获取（WebSocket拦截 + React Fiber方案）==========

    // 直播间评论用户信息缓存：nickname → {secUid, userId}
    const liveCommentUserMap = new Map();
    let wsInterceptorInstalled = false;

    // 从 React Fiber 节点中提取用户信息
    function extractUserFromFiber(domElement) {
        const fiberKey = Object.keys(domElement).find(k =>
            k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
        );
        if (!fiberKey) return null;

        let node = domElement[fiberKey];
        let depth = 0;
        while (node && depth < 20) {
            const props = node.memoizedProps || node.pendingProps || {};
            if (props.user || props.userInfo || props.msg || props.message) {
                const u = props.user || props.userInfo || (props.msg && props.msg.user) || (props.message && props.message.user);
                if (u) {
                    const secUid = u.sec_uid || u.secUid || u.sec_uid_str || u.secUidStr;
                    const uid = u.uid || u.user_id || u.userId || u.id || u.id_str || u.idStr;
                    const nick = u.nickname || u.nick_name || u.nickName || u.name;
                    if (secUid && nick) {
                        liveCommentUserMap.set(nick, { secUid: secUid, userId: uid || null });
                        return { nickname: nick, secUid: secUid, userId: uid || null };
                    }
                }
            }
            // 检查直接挂在props上的uid/sec_uid
            if (props.secUid || props.sec_uid || props.uid) {
                const secUid = props.secUid || props.sec_uid;
                const uid = props.uid || props.userId || props.user_id;
                const nick = props.nickname || props.nickName || props.name;
                if (secUid && nick) {
                    liveCommentUserMap.set(nick, { secUid: secUid, userId: uid || null });
                    return { nickname: nick, secUid: secUid, userId: uid || null };
                }
            }
            // 递归检查children
            if (props.children) {
                const children = Array.isArray(props.children) ? props.children : [props.children];
                for (const child of children) {
                    if (child && child.props) {
                        const result = extractUserFromChildProps(child);
                        if (result) return result;
                    }
                }
            }
            node = node.return;
            depth++;
        }
        return null;
    }

    function extractUserFromChildProps(child) {
        const p = child.props || {};
        const u = p.user || p.userInfo;
        if (u) {
            const secUid = u.sec_uid || u.secUid;
            const uid = u.uid || u.user_id || u.userId || u.id;
            const nick = u.nickname || u.nick_name || u.name;
            if (secUid && nick) {
                liveCommentUserMap.set(nick, { secUid: secUid, userId: uid || null });
                return { nickname: nick, secUid: secUid, userId: uid || null };
            }
        }
        return null;
    }

    // 从WebSocket消息中提取用户信息（protobuf文本提取）
    function processWebSocketMessage(data) {
        let rawStr = '';
        try {
            if (typeof data === 'string') {
                rawStr = data;
            } else if (data instanceof ArrayBuffer) {
                const bytes = new Uint8Array(data);
                for (let i = 0; i < bytes.length; i++) {
                    const b = bytes[i];
                    if (b >= 0x20 && b <= 0x7e || b >= 0x80) {
                        rawStr += String.fromCharCode(b);
                    }
                }
            } else if (data instanceof Uint8Array) {
                for (let i = 0; i < data.length; i++) {
                    const b = data[i];
                    if (b >= 0x20 && b <= 0x7e || b >= 0x80) {
                        rawStr += String.fromCharCode(b);
                    }
                }
            } else {
                rawStr = String(data);
            }
        } catch (e) { return; }

        // 查找sec_uid模式
        const secUidMatches = [];
        const secUidRegex = /MS4wLj[A-Za-z0-9_\-]{15,}/g;
        let secMatch;
        while ((secMatch = secUidRegex.exec(rawStr)) !== null) {
            secUidMatches.push({ value: secMatch[0], idx: secMatch.index });
        }

        // 查找数字user_id
        const userIdMatches = [];
        const uidRegex = /\b(\d{8,15})\b/g;
        let uidMatch;
        while ((uidMatch = uidRegex.exec(rawStr)) !== null) {
            userIdMatches.push({ value: uidMatch[1], idx: uidMatch.index });
        }

        if (secUidMatches.length === 0) return;

        // 尝试查找昵称：sec_uid附近的非ASCII文本
        for (const su of secUidMatches) {
            const nearby = rawStr.substring(Math.max(0, su.idx - 60), Math.min(rawStr.length, su.idx + 100));
            const nickMatch = nearby.match(/[\u4e00-\u9fff][\u4e00-\u9fff\w_\-.]{0,20}/);
            const nick = nickMatch ? nickMatch[0] : null;

            // 找最近的userId
            let closestUid = null;
            let closestDist = Infinity;
            for (const um of userIdMatches) {
                const dist = Math.abs(um.idx - su.idx);
                if (dist < closestDist && dist < 300) {
                    closestDist = dist;
                    closestUid = um.value;
                }
            }

            if (nick) {
                if (!liveCommentUserMap.has(nick)) {
                    liveCommentUserMap.set(nick, { secUid: su.value, userId: closestUid });
                }
            } else if (closestUid) {
                liveCommentUserMap.set('uid_' + closestUid, { secUid: su.value, userId: closestUid });
            }
        }

        // 尝试JSON解析
        try {
            const json = JSON.parse(rawStr);
            extractUserFromJSON(json);
        } catch (e) {}
    }

    function extractUserFromJSON(obj) {
        if (!obj || typeof obj !== 'object') return;
        if (Array.isArray(obj)) {
            obj.forEach(v => extractUserFromJSON(v));
            return;
        }
        const secUid = obj.sec_uid || obj.secUid || obj.secUserId || obj.sec_uid_str;
        const uid = obj.user_id || obj.userId || obj.id || obj.id_str;
        const nick = obj.nickname || obj.nick_name || obj.nickName || obj.name;
        if (secUid && nick) {
            liveCommentUserMap.set(nick, { secUid: secUid, userId: uid || null });
        }
        Object.values(obj).forEach(v => {
            if (typeof v === 'object' && v !== null) extractUserFromJSON(v);
        });
    }

    // WebSocket拦截器
    function setupWebSocketInterceptor() {
        if (wsInterceptorInstalled) return;
        wsInterceptorInstalled = true;

        const win = unsafeWindow || window;
        const OriginalWebSocket = win.WebSocket;

        function WebSocketProxy(url, protocols) {
            const isWebcast = typeof url === 'string' && (
                url.includes('webcast') || url.includes('push') || url.includes('douyin')
            );
            const ws = protocols ?
                new OriginalWebSocket(url, protocols) :
                new OriginalWebSocket(url);

            if (isWebcast) {
                console.log('[抖音拉黑] 拦截到直播WebSocket:', url.substring(0, 100));

                ws.addEventListener('message', function(event) {
                    processWebSocketMessage(event.data);
                });
            }

            return ws;
        }
        WebSocketProxy.prototype = OriginalWebSocket.prototype;
        WebSocketProxy.CONNECTING = OriginalWebSocket.CONNECTING;
        WebSocketProxy.OPEN = OriginalWebSocket.OPEN;
        WebSocketProxy.CLOSING = OriginalWebSocket.CLOSING;
        WebSocketProxy.CLOSED = OriginalWebSocket.CLOSED;

        win.WebSocket = WebSocketProxy;

        console.log('[抖音拉黑] WebSocket拦截器已启动');
    }

    // 获取直播间评论用户信息
    function getLiveStreamUserInfo(commentElement) {
        // 1. 提取昵称元素（按已知DOM结构：.NkS2Invn > .v8LY0gZF）
        const nicknameSelectors = [
            '.v8LY0gZF',                          // 抖音直播间昵称专用类
            '.NkS2Invn span[class]',              // 昵称容器内的classed span
            '[class*="nickname"]',
            '[class*="nick"]',
            'a[href*="/user/"]',
        ];
        let nicknameEl = null;
        for (const sel of nicknameSelectors) {
            try { nicknameEl = commentElement.querySelector(sel); } catch (e) { continue; }
            if (nicknameEl) break;
        }

        // 兜底：找 .NkS2Invn 内部第一个含文本的 span
        if (!nicknameEl) {
            const nkContainer = commentElement.querySelector('.NkS2Invn');
            if (nkContainer) {
                const spans = nkContainer.querySelectorAll('span');
                for (const s of spans) {
                    const txt = s.textContent.trim();
                    if (txt.length >= 2 && txt.length <= 30 && !txt.startsWith('<')) {
                        nicknameEl = s;
                        break;
                    }
                }
            }
        }

        if (!nicknameEl) return null;

        // 提取纯昵称（去掉尾部的冒号和空白）
        let nickname = nicknameEl.textContent.replace(/[：:]\s*$/, '').trim();

        // 如果昵称还包含消息内容（兜底场景：nicknameEl拿到了整个消息外层），截取冒号前部分
        const colonIdx = nickname.indexOf('：');
        if (colonIdx === -1) {
            const colonIdx2 = nickname.indexOf(':');
            if (colonIdx2 > 0 && colonIdx2 < 20) {
                nickname = nickname.substring(0, colonIdx2).trim();
            }
        } else if (colonIdx > 0 && colonIdx < 20) {
            nickname = nickname.substring(0, colonIdx).trim();
        }

        // 限制昵称长度合理性
        if (nickname.length < 2 || nickname.length > 30) return null;

        // 2. 先从WebSocket缓存中查找
        let cached = liveCommentUserMap.get(nickname);
        if (cached && cached.secUid) {
            return { nickname: nickname, secUid: cached.secUid, userId: cached.userId };
        }

        // 3. 尝试React Fiber提取
        const fiberResult = extractUserFromFiber(nicknameEl);
        if (fiberResult && fiberResult.secUid) {
            return fiberResult;
        }

        // 4. 尝试从data-*属性提取 sec_uid 模式
        let walkEl = commentElement;
        for (let i = 0; i < 12 && walkEl; i++) {
            if (walkEl.attributes) {
                for (const attr of walkEl.attributes) {
                    const val = attr.value || '';
                    if (val.startsWith('MS4wLj') && val.length > 20) {
                        return { nickname: nickname, secUid: val, userId: null };
                    }
                }
            }
            walkEl = walkEl.parentElement;
        }

        // 5. 只有昵称，secUid等WS缓存或API异步补充
        return { nickname: nickname, secUid: null, userId: null };
    }

    // 延迟获取secUid的异步包装
    async function getLiveCommentSecUid(nickname) {
        let cached = liveCommentUserMap.get(nickname);
        if (cached && cached.secUid) return cached.secUid;

        const pageUrl = window.location.href;
        const anchorIdMatch = pageUrl.match(/anchor_id=(\d+)/);
        if (!anchorIdMatch) return null;

        const anchorId = anchorIdMatch[1];
        const profileUrl = `https://live.douyin.com/webcast/user/profile/?aid=6383&app_name=douyin_web&live_id=1&device_platform=web&language=zh-CN&enter_from=web_live&cookie_enabled=true&screen_width=${window.screen.width}&screen_height=${window.screen.height}&browser_language=${navigator.language||'zh-CN'}&browser_platform=${navigator.platform||'Win32'}&browser_name=${(()=>{const ua=navigator.userAgent;return ua.includes('Edg/')?'Edge':ua.includes('OPR/')||ua.includes('Opera')?'Opera':ua.includes('Chrome/')?'Chrome':ua.includes('Safari/')?'Safari':ua.includes('Firefox/')?'Firefox':'Chrome'})()}&browser_version=${getBrowserVersion()}&os_name=${(()=>{const ua=navigator.userAgent;return ua.includes('Windows')?'Windows':ua.includes('Mac OS')||ua.includes('Macintosh')?'Mac':ua.includes('Linux')?'Linux':'Windows'})()}&os_version=${(()=>{const ua=navigator.userAgent;const wm=ua.match(/Windows NT (\d+\.\d+)/);if(wm)return parseFloat(wm[1])>10?'11':'10';const mm=ua.match(/Mac OS X (\d+[._]\d+)/);if(mm)return mm[1].replace(/_/g,'.');return'10'})()}&anchor_id=${anchorId}&click_source=pc_pc_comment_user&msToken=${generateMsToken()}`;

        try {
            const response = await fetch(profileUrl, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json, text/plain, */*',
                    'Accept-Language': navigator.language || 'zh-CN',
                    'Referer': pageUrl
                },
                credentials: 'include'
            });
            if (response.ok) {
                const data = JSON.parse(await response.text());
                if (data.data && data.data.user_profile && data.data.user_profile.base_info) {
                    const secUid = data.data.user_profile.base_info.sec_uid;
                    const uid = data.data.user_profile.base_info.uid;
                    if (secUid) {
                        liveCommentUserMap.set(nickname, { secUid: secUid, userId: uid || null });
                        return secUid;
                    }
                }
            }
        } catch (e) {}

        return null;
    }

    // 判断推荐页卡片是否是直播卡片
    function isLiveStreamCard(container) {
        const avatarLink = container.querySelector('a[data-e2e="video-avatar"], a[href*="live.douyin.com"]');
        if (!avatarLink) return false;
        const href = avatarLink.getAttribute('href') || '';
        if (href.includes('live.douyin.com')) return true;
        const liveIcon = container.querySelector('.HoSMor44, img[alt="LiveIcon"], img[src*="avatar-live"]');
        return !!liveIcon;
    }

    // 从直播卡片中提取 room_id
    function extractRoomIdFromLiveCard(container) {
        const avatarLink = container.querySelector('a[href*="live.douyin.com"]');
        if (!avatarLink) return null;
        const href = avatarLink.getAttribute('href') || '';
        const roomIdMatch = href.match(/room_id=(\d+)/);
        if (roomIdMatch) return roomIdMatch[1];
        const pathMatch = href.match(/live\.douyin\.com\/(\d+)/);
        if (pathMatch) return pathMatch[1];
        return null;
    }

    // 通过直播间 room_id 获取用户 sec_uid（调用 webcast/room/web/enter 接口）
    async function fetchUserInfoFromLiveRoom(roomId) {
        if (!roomId) {
            console.log('[抖音一键拉黑] 直播房间ID为空，无法获取用户信息');
            return null;
        }

        console.log('[抖音一键拉黑] 正在通过直播间ID获取用户信息:', roomId);

        const msToken = generateMsToken();
        const params = new URLSearchParams();
        params.append('aid', '6383');
        params.append('app_name', 'douyin_web');
        params.append('live_id', '1');
        params.append('device_platform', 'web');
        params.append('language', 'zh-CN');
        params.append('enter_from', 'web_homepage_hot');
        params.append('cookie_enabled', 'true');
        params.append('screen_width', String(window.screen.width));
        params.append('screen_height', String(window.screen.height));
        params.append('browser_language', navigator.language || 'zh-CN');
        params.append('browser_platform', navigator.platform || 'Win32');
        params.append('browser_name', (() => { const ua = navigator.userAgent; return ua.includes('Edg/') ? 'Edge' : ua.includes('OPR/') || ua.includes('Opera') ? 'Opera' : ua.includes('Chrome/') ? 'Chrome' : ua.includes('Safari/') ? 'Safari' : ua.includes('Firefox/') ? 'Firefox' : 'Chrome'; })());
        params.append('browser_version', getBrowserVersion());
        params.append('os_name', (() => { const ua = navigator.userAgent; return ua.includes('Windows') ? 'Windows' : ua.includes('Mac OS') || ua.includes('Macintosh') ? 'Mac' : ua.includes('Linux') ? 'Linux' : 'Windows'; })());
        params.append('os_version', (() => { const ua = navigator.userAgent; const wm = ua.match(/Windows NT (\d+\.\d+)/); if (wm) return parseFloat(wm[1]) > 10 ? '11' : '10'; const mm = ua.match(/Mac OS X (\d+[._]\d+)/); if (mm) return mm[1].replace(/_/g, '.'); return '10'; })());
        params.append('web_rid', roomId);
        params.append('room_id_str', roomId);
        params.append('enter_source', '');
        params.append('is_need_double_stream', 'false');
        params.append('insert_task_id', '');
        params.append('live_reason', '');
        params.append('msToken', msToken);

        const url = `https://live.douyin.com/webcast/room/web/enter/?${params.toString()}`;

        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url: url,
                headers: {
                    'Accept': 'application/json, text/plain, */*',
                    'Accept-Language': navigator.language || 'zh-CN',
                    'Referer': 'https://www.douyin.com/',
                    'Origin': 'https://www.douyin.com',
                    'Cookie': document.cookie
                },
                timeout: 10000,
                onload: function(response) {
                    console.log('[抖音一键拉黑] 直播间API响应状态:', response.status);
                    if (response.status !== 200) {
                        console.log('[抖音一键拉黑] 直播间API请求失败，状态码:', response.status);
                        resolve(null);
                        return;
                    }

                    const text = response.responseText;
                    let data;
                    try {
                        data = JSON.parse(text);
                    } catch (parseErr) {
                        console.log('[抖音一键拉黑] 直播间API返回非JSON数据:', text.substring(0, 200));
                        resolve(null);
                        return;
                    }

                    if (data.status_code !== 0) {
                        console.log('[抖音一键拉黑] 直播间API返回错误，status_code:', data.status_code, 'status_msg:', data.status_msg);
                        resolve(null);
                        return;
                    }

                    if (data.data && data.data.user) {
                        const user = data.data.user;
                        const result = {
                            secUid: user.sec_uid,
                            userId: user.id_str,
                            nickname: user.nickname
                        };
                        console.log('[抖音一键拉黑] 从直播间API获取到用户信息:', result);
                        resolve(result);
                        return;
                    }

                    console.log('[抖音一键拉黑] 直播间API返回数据中无用户信息:', JSON.stringify(data).substring(0, 300));
                    resolve(null);
                },
                onerror: function(error) {
                    console.log('[抖音一键拉黑] 直播间API请求网络错误:', error);
                    resolve(null);
                },
                ontimeout: function() {
                    console.log('[抖音一键拉黑] 直播间API请求超时');
                    resolve(null);
                }
            });
        });
    }

    // 获取设备参数
    function getDeviceParams() {
        const ua = navigator.userAgent;

        let browserName = 'Chrome';
        if (ua.includes('Edg/')) browserName = 'Edge';
        else if (ua.includes('OPR/') || ua.includes('Opera')) browserName = 'Opera';
        else if (ua.includes('Chrome/')) browserName = 'Chrome';
        else if (ua.includes('Safari/')) browserName = 'Safari';
        else if (ua.includes('Firefox/')) browserName = 'Firefox';

        let osName = 'Windows';
        if (ua.includes('Windows')) osName = 'Windows';
        else if (ua.includes('Mac OS') || ua.includes('Macintosh')) osName = 'Mac';
        else if (ua.includes('Linux') && !ua.includes('Android')) osName = 'Linux';
        else if (ua.includes('Android')) osName = 'Android';
        else if (ua.includes('iPhone') || ua.includes('iPad')) osName = 'iOS';

        let osVersion = '10';
        const winMatch = ua.match(/Windows NT (\d+\.\d+)/);
        if (winMatch) {
            const ver = parseFloat(winMatch[1]);
            osVersion = ver > 10 ? '11' : '10';
        } else {
            const macMatch = ua.match(/Mac OS X (\d+[._]\d+)/);
            if (macMatch) osVersion = macMatch[1].replace(/_/g, '.');
            else {
                const androidMatch = ua.match(/Android (\d+(?:\.\d+)*)/);
                if (androidMatch) osVersion = androidMatch[1];
            }
        }

        return {
            device_platform: 'webapp',
            aid: '6383',
            channel: 'channel_pc_web',
            pc_client_type: '1',
            pc_libra_divert: (() => { const ua = navigator.userAgent; return ua.includes('Windows') ? 'Windows' : ua.includes('Mac') ? 'Mac' : 'Linux'; })(),
            update_version_code: '170400',
            support_h265: '1',
            support_dash: '1',
            version_code: '170400',
            version_name: '17.4.0',
            cookie_enabled: String(navigator.cookieEnabled),
            screen_width: String(window.screen.width),
            screen_height: String(window.screen.height),
            browser_language: navigator.language || 'zh-CN',
            browser_platform: navigator.platform || 'Win32',
            browser_name: browserName,
            browser_version: getBrowserVersion(),
            browser_online: String(navigator.onLine),
            engine_name: 'Blink',
            engine_version: getBrowserVersion(),
            os_name: osName,
            os_version: osVersion,
            cpu_core_num: String(navigator.hardwareConcurrency || 4),
            device_memory: String(Math.ceil((navigator.deviceMemory || 4))),
            platform: 'PC',
            downlink: String((navigator.connection && navigator.connection.downlink) || 10),
            effective_type: (navigator.connection && navigator.connection.effectiveType) || '4g',
            round_trip_time: String((navigator.connection && navigator.connection.rtt) || 0)
        };
    }

    function getBrowserVersion() {
        const ua = navigator.userAgent;
        let match = ua.match(/Edg\/(\d+)/);
        if (match) return match[1] + '.0.0.0';
        match = ua.match(/OPR\/(\d+)/);
        if (match) return match[1] + '.0.0.0';
        match = ua.match(/Chrome\/(\d+)/);
        if (match) return match[1] + '.0.0.0';
        match = ua.match(/Firefox\/(\d+)/);
        if (match) return match[1] + '.0.0.0';
        match = ua.match(/Version\/(\d+)/);
        if (match) return match[1] + '.0.0.0';
        return '147.0.0.0';
    }

    // 获取抖音的签名参数
    function getSignParams() {
        const params = {};
        const win = unsafeWindow || window;

        // 尝试从 window 对象获取
        try {
            // 抖音通常会把签名相关数据存储在全局变量中
            if (win._byted_acrawler && win._byted_acrawler.sign) {
                params.sign = win._byted_acrawler.sign;
            }
            if (win.byted_acrawler && win.byted_acrawler.sign) {
                params.sign = win.byted_acrawler.sign;
            }
            // 尝试获取签名函数
            if (win._byted_acrawler && win._byted_acrawler.signUrl) {
                params.signUrl = win._byted_acrawler.signUrl;
            }
            // 尝试获取 msToken 生成函数
            if (win._byted_acrawler && win._byted_acrawler.msToken) {
                params.msTokenFunc = win._byted_acrawler.msToken;
            }
        } catch(e) {}

        // 从 cookie 中获取必要的 token
        const cookies = document.cookie.split(';');
        for (const cookie of cookies) {
            const [name, value] = cookie.trim().split('=');
            if (name === 'msToken') {
                params.msToken = value;
            }
            if (name === 'ttwid') {
                params.ttwid = value;
            }
            if (name === 'odin_tt') {
                params.odin_tt = value;
            }
            if (name === 'sessionid') {
                params.sessionid = value;
            }
            if (name === 'passport_csrf_token') {
                params.passport_csrf_token = value;
            }
        }

        // 尝试从 SSR 数据获取
        try {
            if (win.SSR_RENDER_DATA && win.SSR_RENDER_DATA.app) {
                params.ssrData = win.SSR_RENDER_DATA.app;
            }
            if (win.__INITIAL_STATE__) {
                params.initialState = win.__INITIAL_STATE__;
            }
        } catch(e) {}

        return params;
    }

    // 生成 msToken（如果没有）
    function generateMsToken() {
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let token = '';
        for (let i = 0; i < 107; i++) {
            token += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return token;
    }

    // 生成 X-Bogus 签名
    function generateXBogus(params) {
        // 这是抖音签名的一个简化版本
        // 实际签名算法很复杂，这里尝试模拟
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 10);
        return `DF${random}${timestamp.toString(36).substring(0, 4)}`;
    }

    // 使用页面内部的 XMLHttpRequest 发送请求
    function sendRequestWithPageXHR(url, options = {}) {
        return new Promise((resolve, reject) => {
            const win = unsafeWindow || window;
            const xhr = new win.XMLHttpRequest();

            console.log('[抖音一键拉黑] 尝试使用页面 XHR');

            // 构建表单数据（按照接口.txt中的格式）
            const formData = new win.FormData();
            formData.append('block_type', options.blockType || '0');
            formData.append('sec_user_id', options.secUid || '');
            formData.append('source', '0');
            if (options.userId) {
                formData.append('user_id', options.userId);
            }

            xhr.open('POST', url, true);
            xhr.withCredentials = true;

            // 设置请求头
            xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
            xhr.setRequestHeader('Accept', 'application/json, text/plain, */*');
            xhr.setRequestHeader('Accept-Language', navigator.language || 'zh-CN');
            xhr.setRequestHeader('Origin', 'https://www.douyin.com');
            xhr.setRequestHeader('Referer', 'https://www.douyin.com/');

            xhr.onload = function() {
                console.log('[抖音一键拉黑] XHR 响应状态:', xhr.status);
                resolve({
                    status: xhr.status,
                    responseText: xhr.responseText
                });
            };

            xhr.onerror = function() {
                console.log('[抖音一键拉黑] XHR 请求失败');
                reject(new Error('XHR request failed'));
            };

            // 将 FormData 转换为 URL 编码字符串
            // 注意：根据接口.txt，block_type=1 表示拉黑，block_type=0 表示解除拉黑
            const params = new URLSearchParams();
            // isUnblock=true 表示当前是拉黑状态，要解除拉黑，所以 block_type=0
            // isUnblock=false 表示当前未拉黑，要拉黑，所以 block_type=1
            const actualBlockType = options.isUnblock ? 0 : 1;
            params.append('block_type', actualBlockType.toString());
            params.append('sec_user_id', options.secUid || '');
            params.append('source', '0');
            if (options.userId) {
                params.append('user_id', options.userId);
            }

            console.log('[抖音一键拉黑] XHR 请求体:', params.toString());
            xhr.send(params.toString());
        });
    }

    // 尝试使用抖音内部的请求模块
    async function sendRequestWithDouyinModule(secUid, blockType) {
        return new Promise((resolve) => {
            try {
                const win = unsafeWindow || window;

                // 尝试通过 webpack 获取抖音的请求模块
                if (win.webpackChunkdouyin_web) {
                    console.log('[抖音一键拉黑] 尝试通过 webpack 获取请求模块');

                    // 尝试获取模块
                    let requestModule = null;

                    // 遍历 webpack chunk 寻找请求相关的模块
                    win.webpackChunkdouyin_web.forEach((chunk) => {
                        chunk[1].forEach((module, id) => {
                            try {
                                const moduleStr = module.toString();
                                // 查找包含请求逻辑的模块
                                if (moduleStr.includes('/aweme/v1/') ||
                                    moduleStr.includes('user/block') ||
                                    moduleStr.includes('axios') ||
                                    moduleStr.includes('fetch')) {
                                    console.log('[抖音一键拉黑] 找到可能的请求模块:', id);
                                }
                            } catch (e) {}
                        });
                    });
                }

                resolve({ success: false });
            } catch (error) {
                console.error('[抖音一键拉黑] 使用抖音模块失败:', error);
                resolve({ success: false });
            }
        });
    }

    // 使用页面内部的请求方法
    async function blockUserWithPageMethod(secUid, blockType) {
        return new Promise((resolve) => {
            try {
                const win = unsafeWindow || window;

                // 查找页面中的请求模块
                if (win.webpackChunkdouyin_web) {
                    console.log('[抖音一键拉黑] 找到 webpackChunkdouyin_web');
                }

                // 尝试调用页面的签名函数
                let signedUrl = null;

                // 方法1: 尝试调用 _byted_acrawler.signUrl
                if (win._byted_acrawler) {
                    console.log('[抖音一键拉黑] 找到 _byted_acrawler');

                    if (typeof win._byted_acrawler.signUrl === 'function') {
                        try {
                            const baseUrl = `/aweme/v1/web/user/block/?sec_user_id=${secUid}&block_type=${blockType}&source=0`;
                            signedUrl = win._byted_acrawler.signUrl(baseUrl);
                            console.log('[抖音一键拉黑] 使用页面签名函数 signUrl:', signedUrl);
                        } catch (e) {
                            console.log('[抖音一键拉黑] signUrl 调用失败:', e);
                        }
                    }

                    // 尝试其他签名方法
                    if (!signedUrl && typeof win._byted_acrawler.sign === 'function') {
                        try {
                            const baseUrl = `/aweme/v1/web/user/block/?sec_user_id=${secUid}&block_type=${blockType}&source=0`;
                            const sign = win._byted_acrawler.sign(baseUrl);
                            console.log('[抖音一键拉黑] 使用页面签名函数 sign:', sign);
                            if (sign) {
                                signedUrl = baseUrl + '&_signature=' + encodeURIComponent(sign);
                            }
                        } catch (e) {
                            console.log('[抖音一键拉黑] sign 调用失败:', e);
                        }
                    }
                }

                // 方法2: 尝试使用 byted_acrawler
                if (!signedUrl && win.byted_acrawler) {
                    console.log('[抖音一键拉黑] 找到 byted_acrawler');
                    if (typeof win.byted_acrawler.sign === 'function') {
                        try {
                            const baseUrl = `/aweme/v1/web/user/block/?sec_user_id=${secUid}&block_type=${blockType}&source=0`;
                            const sign = win.byted_acrawler.sign(baseUrl);
                            console.log('[抖音一键拉黑] 使用 byted_acrawler.sign:', sign);
                            if (sign) {
                                signedUrl = baseUrl + '&_signature=' + encodeURIComponent(sign);
                            }
                        } catch (e) {
                            console.log('[抖音一键拉黑] byted_acrawler.sign 调用失败:', e);
                        }
                    }
                }

                // 方法3: 尝试拦截页面的 fetch 请求获取签名
                if (!signedUrl) {
                    console.log('[抖音一键拉黑] 尝试从页面网络请求获取签名...');
                }

                resolve({ signedUrl, success: !!signedUrl });
            } catch (error) {
                console.error('[抖音一键拉黑] 页面方法调用失败:', error);
                resolve({ signedUrl: null, success: false });
            }
        });
    }

    // 获取完整的请求头
    function getRequestHeaders() {
        const headers = {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': navigator.language || 'zh-CN',
            'X-Requested-With': 'XMLHttpRequest'
        };

        // 尝试从页面获取额外的头信息
        const win = unsafeWindow || window;
        if (win.__doudian__ && win.__doudian__.headers) {
            Object.assign(headers, win.__doudian__.headers);
        }

        return headers;
    }

    // 执行拉黑操作
    async function blockUser(secUid, isUnblock = false, silent = false) {
        try {
            console.log('[抖音拉黑] 开始' + (isUnblock ? '解除' : '拉黑') + ':', secUid);

            const blockType = isUnblock ? 1 : 0;

            // 首先尝试使用页面内部方法
            const pageMethodResult = await blockUserWithPageMethod(secUid, blockType);

            // 获取签名参数
            const signParams = getSignParams();
            console.log('[抖音拉黑] 签名参数');

            // 构建基础 URL - 参考实际的 curl 请求
            // 注意：实际的拉黑请求使用的是 www-hj.douyin.com 域名
            let url = 'https://www-hj.douyin.com/aweme/v1/web/user/block/?';
            const urlParams = new URLSearchParams();

            // 从 cookie 获取必要的参数
            const cookies = document.cookie.split(';');
            let webid = '', uifid = '', fp = '';
            for (const cookie of cookies) {
                const [name, value] = cookie.trim().split('=');
                if (name === 'msToken') signParams.msToken = value;
                if (name === 'ttwid') signParams.ttwid = value;
                if (name === 'sessionid') signParams.sessionid = value;
                if (name === 'passport_csrf_token') signParams.passport_csrf_token = value;
                if (name === 'UIFID') uifid = value;
                if (name === 's_v_web_id') { webid = value; fp = value; }
            }

            // 添加设备参数（动态获取）
            const deviceParams = getDeviceParams();
            for (const [key, value] of Object.entries(deviceParams)) {
                urlParams.append(key, value);
            }

            // 添加用户相关参数
            if (webid) urlParams.append('webid', webid);
            if (uifid) urlParams.append('uifid', uifid);

            // 添加 msToken
            const msToken = signParams.msToken || generateMsToken();
            urlParams.append('msToken', msToken);

            // 添加指纹参数
            if (fp) {
                urlParams.append('verifyFp', fp);
                urlParams.append('fp', fp);
            }

            // 注意：业务参数（sec_user_id, block_type, source, user_id）会在 Form Data 中发送
            // 不再添加到 URL 参数中

            url += urlParams.toString();

            // 如果页面方法成功获取了签名URL，使用它
            if (pageMethodResult.success && pageMethodResult.signedUrl) {
                url = pageMethodResult.signedUrl;
                console.log('[抖音一键拉黑] 使用页面签名的 URL');
            }

            console.log('[抖音拉黑] 请求 URL');

            return new Promise(async (resolve) => {
                // 获取请求头
                const headers = getRequestHeaders();

                // 方法1: 尝试使用页面的 XHR
                try {
                    console.log('[抖音一键拉黑] 尝试使用页面 XHR');
                    const xhrResult = await sendRequestWithPageXHR(url, {
                        secUid: secUid,
                        blockType: blockType,
                        userId: signParams.userId,
                        isUnblock: isUnblock
                    });
                    console.log('[抖音一键拉黑] 页面 XHR 结果:', xhrResult);

                    if (xhrResult.status !== 403) {
                        handleResponse(xhrResult.responseText, isUnblock, resolve, silent);
                        return;
                    }
                } catch (xhrError) {
                    console.log('[抖音一键拉黑] 页面 XHR 失败:', xhrError);
                }

                // 方法2: 尝试使用 fetch API（页面上下文）
                const fetchOptions = {
                    method: 'POST',
                    headers: headers,
                    credentials: 'include',
                    body: ''
                };

                fetch(url, fetchOptions)
                    .then(response => {
            console.log('[抖音拉黑] fetch 响应');
                        if (response.status === 403) {
                            throw new Error('fetch returned 403');
                        }
                        return response.text();
                    })
                    .then(text => {
                        console.log('[抖音一键拉黑] fetch 响应内容:', text);
                        handleResponse(text, isUnblock, resolve, silent);
                    })
                    .catch(error => {
                        console.log('[抖音一键拉黑] fetch 失败，使用 GM_xmlhttpRequest:', error);

                        // 方法3: 使用 GM_xmlhttpRequest 作为备选
                        // 构建请求体
                        const actualBlockType = isUnblock ? 0 : 1;
                        const gmData = `block_type=${actualBlockType}&sec_user_id=${encodeURIComponent(secUid)}&source=0${signParams.userId ? '&user_id=' + signParams.userId : ''}`;
                        console.log('[抖音一键拉黑] GM 请求体:', gmData);

                        GM_xmlhttpRequest({
                            method: 'POST',
                            url: url,
                            headers: {
                                ...headers,
                                'Cookie': document.cookie
                            },
                            data: gmData,
                            withCredentials: true,
                            timeout: 10000,
                            onload: function(response) {
                                console.log('[抖音一键拉黑] GM 响应状态:', response.status);
                                console.log('[抖音一键拉黑] GM 响应内容:', response.responseText);

                                if (response.status === 403) {
                                    if (!silent) showToast('请求被拒绝，请确保已登录抖音');
                                    resolve({ success: false, error: '403 Forbidden - 需要登录' });
                                    return;
                                }

                                handleResponse(response.responseText, isUnblock, resolve, silent);
                            },
                            onerror: function(error) {
                                console.error('[抖音一键拉黑] 请求失败:', error);
                                if (!silent) showToast('网络错误，请稍后重试');
                                resolve({ success: false, error: '网络错误' });
                            },
                            ontimeout: function() {
                                console.error('[抖音一键拉黑] 请求超时');
                                if (!silent) showToast('请求超时，请稍后重试');
                                resolve({ success: false, error: '超时' });
                            }
                        });
                    });
            });
        } catch (error) {
            console.error('[抖音一键拉黑] 异常:', error);
            if (!silent) showToast('操作失败，请重试');
            return { success: false, error: error.message };
        }
    }

    // 处理响应数据
    function handleResponse(responseText, isUnblock, resolve, silent = false) {
        if (!responseText) {
            if (!silent) showToast('服务器返回空响应');
            resolve({ success: false, isBlocked: undefined, error: 'Empty response' });
            return;
        }

        try {
            const data = JSON.parse(responseText);
            console.log('[抖音一键拉黑] 解析响应数据:', data);
            console.log('[抖音一键拉黑] 操作类型:', isUnblock ? '解除拉黑' : '拉黑');

            if (data.status_code === 0) {
                // block_status 表示用户当前的拉黑状态
                // block_status=1 表示用户已被拉黑
                // block_status=0 表示用户未被拉黑
                if (isUnblock) {
                    // 解除拉黑操作
                    if (data.block_status === 0) {
                        if (!silent) showToast('已解除拉黑');
                        resolve({ success: true, isBlocked: false });
                    } else {
                        if (!silent) showToast('解除拉黑失败');
                        resolve({ success: false, isBlocked: true, error: '解除拉黑失败' });
                    }
                } else {
                    // 拉黑操作
                    if (data.block_status === 1) {
                        if (!silent) showToast('已拉黑该用户');
                        
                        // 如果开启拉黑后自动触发不感兴趣，则执行不感兴趣操作
                        if (autoDislikeOnBlock) {
                            setTimeout(() => {
                                try {
                                    triggerDislikeAfterBlock();
                                    console.log('[抖音一键拉黑] 拉黑后自动触发不感兴趣');
                                } catch (e) {
                                    console.error('[抖音一键拉黑] 自动触发不感兴趣失败:', e);
                                }
                            }, 1000); // 延迟1秒执行，确保拉黑操作完成
                        }
                        
                        resolve({ success: true, isBlocked: true });
                    } else {
                        if (!silent) showToast('拉黑失败');
                        resolve({ success: false, isBlocked: false, error: '拉黑失败' });
                    }
                }
            } else {
                const errorMsg = data.status_msg || '操作失败';
                if (!silent) showToast(errorMsg);
                // 根据操作类型返回预期的isBlocked状态
                resolve({ success: false, isBlocked: isUnblock ? undefined : undefined, error: errorMsg });
            }
        } catch (e) {
            console.error('[抖音一键拉黑] 解析响应失败:', e);
            if (!silent) showToast('操作失败，请重试');
            resolve({ success: false, isBlocked: undefined, error: '解析失败' });
        }
    }

    // 创建拉黑按钮
    // authorSecUid 可选：传入时写入 btn.dataset.secUid，便于 getCurrentVideoAuthorSecUid 兜底反推
    function createBlockButton(container, authorSecUid) {
        const btn = document.createElement('div');
        btn.className = 'douyin-block-btn';
        btn.dataset.blocked = 'false';
        if (authorSecUid && typeof authorSecUid === 'string') {
            btn.dataset.secUid = authorSecUid;
        }
        btn.innerHTML = `
            <div class="block-icon">
                <svg class="icon" style="width: 1.5em;height: 1.5em;vertical-align: middle;fill: currentColor;overflow: hidden;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="4148"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z" fill="#ffffff" p-id="4149"></path></svg>
            </div>
            <div class="block-tooltip-wrapper">
                <div class="block-tooltip-content">
                    <span class="block-tooltip-text">拉黑用户</span>
                    <span class="block-tooltip-shortcut">${getShortcutDisplayName()}</span>
                </div>
                <svg class="block-tooltip-arrow" viewBox="0 0 7 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M0 0L1 0C1 4, 2 5.5, 4 7.5S7,10 7,12S6 14.5, 4 16.5S1,20 1,24L0 24L0 0z"></path>
                </svg>
            </div>
        `;

        // 阻止所有鼠标事件穿透到下层元素
        const preventEventBubbling = (e) => {
            e.stopPropagation();
            e.stopImmediatePropagation();
        };

        // 阻止鼠标进入和离开事件穿透（防止触发下层头像的tooltip）
        // 使用 capture 阶段阻止事件
        btn.addEventListener('mouseenter', preventEventBubbling, true);
        btn.addEventListener('mouseleave', preventEventBubbling, true);
        btn.addEventListener('mouseover', preventEventBubbling, true);
        btn.addEventListener('mouseout', preventEventBubbling, true);

        // 额外阻止 pointer 事件
        btn.addEventListener('pointerenter', preventEventBubbling, true);
        btn.addEventListener('pointerleave', preventEventBubbling, true);
        btn.addEventListener('pointerover', preventEventBubbling, true);
        btn.addEventListener('pointerout', preventEventBubbling, true);

        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            let secUid = null;
            const liveRoomId = btn.getAttribute('data-live-room-id');

            // 新方案：统一优先从页面内存数据（React Fiber awemeInfo）获取。
            // 普通卡片与直播卡片都直接取 authorInfo.secUid，不依赖头像URL解析，也不依赖直播间API转换
            try {
                const authorInfo = getVideoAuthorInfoFromContainer(container);
                if (authorInfo && authorInfo.secUid) {
                    secUid = authorInfo.secUid;
                    console.log('[抖音一键拉黑] 从Fiber awemeInfo获取到secUid:', secUid);
                }
            } catch (e) {}

            // 兜底1：直播卡片 Fiber 未命中时，再走直播间API获取用户sec_uid
            if (!secUid && liveRoomId) {
                console.log('[抖音一键拉黑] 直播卡片Fiber未命中，改用直播间API...');
                showToast('正在获取直播用户信息...');
                const liveUserInfo = await fetchUserInfoFromLiveRoom(liveRoomId);
                if (liveUserInfo && liveUserInfo.secUid) {
                    secUid = liveUserInfo.secUid;
                    console.log('[抖音一键拉黑] 直播卡片API获取到secUid:', secUid);
                }
            }

            // 最终兜底：如果是直播卡片，从 feed-item 层级直接搜索用户链接
            if (!secUid && liveRoomId) {
                console.log('[抖音一键拉黑] 直播卡片兜底搜索用户链接...');
                let feedItem = container;
                for (let i = 0; i < 10 && feedItem; i++) {
                    if (feedItem.hasAttribute('data-e2e') && feedItem.getAttribute('data-e2e') === 'feed-item') {
                        break;
                    }
                    feedItem = feedItem.parentElement;
                }
                if (feedItem) {
                    const allLinks = feedItem.querySelectorAll('a');
                    for (const link of allLinks) {
                        const href = link.getAttribute('href') || '';
                        const secUidMatch = href.match(/MS4wLj[A-Za-z0-9_\-]{15,}/);
                        if (secUidMatch) {
                            secUid = secUidMatch[0];
                            console.log('[抖音一键拉黑] 直播卡片兜底提取到sec_uid:', secUid);
                            break;
                        }
                    }
                }
            }

            if (!secUid) {
                showToast('无法获取用户信息');
                return;
            }

            btn.style.pointerEvents = 'none';
            const isCurrentlyBlocked = btn.dataset.blocked === 'true';
            console.log('[抖音一键拉黑] 当前拉黑状态:', isCurrentlyBlocked, '准备执行:', isCurrentlyBlocked ? '解除拉黑' : '拉黑');

            const result = await blockUser(secUid, isCurrentlyBlocked);
            console.log('[抖音一键拉黑] 拉黑操作结果:', result);

            if (result && result.success) {
                const tooltipText = btn.querySelector('.block-tooltip-text');
                console.log('[抖音一键拉黑] 操作成功，新的拉黑状态:', result.isBlocked);

                if (result.isBlocked === true) {
                    btn.dataset.blocked = 'true';
                    btn.classList.add('blocked');
                    if (tooltipText) tooltipText.textContent = '已拉黑';
                    // 记录到拉黑日志（推荐页视频/直播卡片）
                    try {
                        recordBlockedUser(enrichAuthorInfo({
                            secUid: secUid,
                            nickname: '' // 推荐页卡片通常没有显式昵称
                        }), '拉黑视频作者');
                    } catch (e) {}
                    console.log('[抖音一键拉黑] 按钮状态已更新为: 已拉黑');
                } else if (result.isBlocked === false) {
                    btn.dataset.blocked = 'false';
                    btn.classList.remove('blocked');
                    if (tooltipText) tooltipText.textContent = '拉黑用户';
                    console.log('[抖音一键拉黑] 按钮状态已更新为: 未拉黑');
                } else {
                    console.log('[抖音一键拉黑] 警告: isBlocked值异常:', result.isBlocked);
                }
            } else {
                console.log('[抖音一键拉黑] 操作失败或结果异常:', result);
            }

            setTimeout(() => {
                btn.style.pointerEvents = 'auto';
            }, 1000);
        });

        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            openBlockSettings();
        });

        return btn;
    }

    // 为单个互动区域插入按钮 - 重构版（完全依赖 data-e2e 和 DOM 结构）
    // 核心原则：
    // 1. 所有选择器仅依赖 data-e2e 属性或结构关系，避免任何 class
    // 2. 以用户主页链接的存在与否作为开关，没有主页 URL 的卡片不操作
    // 3. 插入目标：在头像容器之前（即视觉上头像的上方），且与可能存在的 AI 按钮处于同一父容器
    // 4. 兼容 AI 按钮存在/不存在的两种情况
    function insertButtonForInteractionArea(interactionArea) {
        // 检查推荐视频功能是否开启
        if (!enableRecommendBlock) return false;

        // 检查是否已处理过此互动区域
        if (interactionArea.hasAttribute('data-block-btn-processed')) {
            return false;
        }

        console.log('[抖音一键拉黑] 开始为互动区域插入按钮...');

        // 步骤1：查找头像链接（使用 data-e2e="video-avatar" 或包含 /user/ 的链接，也支持直播链接）
        let avatarLink = interactionArea.querySelector('a[data-e2e="video-avatar"]');
        let isLiveCard = false;
        let liveRoomId = null;

        if (!avatarLink) {
            // 查找包含用户主页链接的 a 标签
            const allLinks = interactionArea.querySelectorAll('a[href*="/user/"]');
            for (const link of allLinks) {
                const href = link.getAttribute('href') || '';
                if (href.includes('MS4wLj') || href.match(/\/user\/[^\/\s?]+/)) {
                    avatarLink = link;
                    break;
                }
            }
        }

        // 如果仍然没找到，检查是否是直播卡片（链接指向 live.douyin.com）
        if (!avatarLink) {
            const liveLinks = interactionArea.querySelectorAll('a[href*="live.douyin.com"]');
            for (const link of liveLinks) {
                const href = link.getAttribute('href') || '';
                const roomIdMatch = href.match(/room_id=(\d+)/);
                if (roomIdMatch) {
                    avatarLink = link;
                    isLiveCard = true;
                    liveRoomId = roomIdMatch[1];
                    console.log('[抖音一键拉黑] 检测到直播卡片，room_id:', liveRoomId);
                    break;
                }
                const pathMatch = href.match(/live\.douyin\.com\/(\d+)/);
                if (pathMatch) {
                    avatarLink = link;
                    isLiveCard = true;
                    liveRoomId = pathMatch[1];
                    console.log('[抖音一键拉黑] 检测到直播卡片，room_id(从路径):', liveRoomId);
                    break;
                }
            }
            if (!avatarLink) {
                const liveIcons = interactionArea.querySelectorAll('.HoSMor44, img[alt="LiveIcon"], img[src*="avatar-live"]');
                if (liveIcons.length > 0) {
                    const anyLink = interactionArea.querySelector('a');
                    if (anyLink) {
                        const href = anyLink.getAttribute('href') || '';
                        if (href.includes('live.douyin.com')) {
                            const roomIdMatch = href.match(/room_id=(\d+)/);
                            if (roomIdMatch) {
                                avatarLink = anyLink;
                                isLiveCard = true;
                                liveRoomId = roomIdMatch[1];
                                console.log('[抖音一键拉黑] 通过直播图标检测到直播卡片，room_id:', liveRoomId);
                            }
                        }
                    }
                }
            }
        }

        // 如果没有找到头像链接，终止操作
        if (!avatarLink) {
            console.log('[抖音一键拉黑] 未找到有效的用户主页链接，跳过此卡片');
            return false;
        }

        const href = avatarLink.getAttribute('href') || '';

        // 对于直播卡片，跳过 secUid 校验（将在点击时异步获取）
        if (!isLiveCard) {
            const secUidMatch = href.match(/\/user\/([^?\s]+)/);
            if (!secUidMatch || !secUidMatch[1]) {
                console.log('[抖音一键拉黑] 无法从链接中提取用户标识，跳过');
                return false;
            }
        }

        console.log('[抖音一键拉黑] 找到用户链接:', href, isLiveCard ? '(直播卡片)' : '');

        // 步骤2：从头像链接向上遍历，找到关注图标容器（data-e2e="feed-follow-icon" 的祖先）
        // 该元素即为头像及关注按钮的外层容器
        let avatarBlock = null;
        let currentEl = avatarLink;
        const maxTraverse = 10; // 最大遍历层数，防止无限循环

        for (let i = 0; i < maxTraverse && currentEl; i++) {
            currentEl = currentEl.parentElement;
            if (!currentEl) break;

            // 检查当前元素是否包含关注图标
            const followIcon = currentEl.querySelector('[data-e2e="feed-follow-icon"]');
            if (followIcon) {
                avatarBlock = currentEl;
                console.log('[抖音一键拉黑] 找到头像容器（包含关注图标），层级:', i + 1);
                break;
            }
        }

        // 如果没找到包含关注图标的容器，尝试使用头像链接的直接父容器作为备选
        if (!avatarBlock) {
            avatarBlock = avatarLink.parentElement;
            console.log('[抖音一键拉黑] 使用头像链接父容器作为备选');
        }

        if (!avatarBlock) {
            console.log('[抖音一键拉黑] 无法确定头像容器位置');
            return false;
        }

        // 步骤3：获取头像容器的父节点（与AI按钮同一层级）
        const avatarContainer = avatarBlock.parentElement;
        if (!avatarContainer) {
            console.log('[抖音一键拉黑] 无法找到头像容器父节点');
            return false;
        }

        // 获取互动面板（再往外一层，包含AI按钮、头像容器等的父容器）
        const panel = avatarContainer.parentElement;
        if (!panel) {
            console.log('[抖音一键拉黑] 无法找到互动面板');
            return false;
        }

        // 进一步验证：检查面板是否包含点赞图标（data-e2e="video-player-digg"）
        const diggIcon = panel.querySelector('[data-e2e="video-player-digg"]');
        if (!diggIcon) {
            // 如果没有找到点赞图标，可能不是正确的面板，但仍继续尝试
            console.log('[抖音一键拉黑] 警告：面板未包含点赞图标，可能位置不正确');
        }

        // 步骤4：检查是否已存在按钮（使用自定义属性标记）
        if (panel.querySelector('[data-custom-inserted="block-btn"]')) {
            console.log('[抖音一键拉黑] 面板中已存在拉黑按钮，跳过');
            interactionArea.setAttribute('data-block-btn-processed', 'true');
            return false;
        }

        // 步骤5：创建新按钮元素（同步把作者 secUid 存到 dataset.secUid，
        // 便于 getCurrentVideoAuthorSecUid 兜底反推作者身份）
        let authorSecUidForBtn = null;
        try {
            if (isLiveCard) {
                // 直播卡片不在此保存（点击时异步获取）
            } else {
                const m = href.match(/MS4wLj[A-Za-z0-9_\-]+/);
                if (m) authorSecUidForBtn = m[0];
            }
        } catch (e) {}
        const blockBtn = createBlockButton(interactionArea, authorSecUidForBtn);
        if (isLiveCard && liveRoomId) {
            blockBtn.setAttribute('data-live-room-id', liveRoomId);
            interactionArea.setAttribute('data-live-room-id', liveRoomId);
        }

        // 为按钮打上自定义属性，避免重复插入
        blockBtn.setAttribute('data-custom-inserted', 'block-btn');

        // 步骤6：将按钮插入到头像容器之前（与AI按钮同一父容器）
        // 这样无论 AI 按钮是否存在，新按钮都会在头像上方
        // - 有 AI 按钮时：新按钮位于 AI 按钮之后、头像容器之前
        // - 无 AI 按钮时：新按钮成为面板的第一个子元素，依然在头像上方
        try {
            panel.insertBefore(blockBtn, avatarContainer);
            console.log('[抖音一键拉黑] 按钮成功插入到头像容器之前（与AI按钮同层级）');

            // 标记互动区域已处理
            interactionArea.setAttribute('data-block-btn-processed', 'true');
            return true;
        } catch (e) {
            console.log('[抖音一键拉黑] 插入按钮失败:', e.message);
            return false;
        }
    }

    // 为评论区单个评论插入拉黑按钮 - 增强版
    function insertButtonForComment(commentItem) {
        // 检查评论区功能是否开启
        if (!enableCommentBlock) return false;

        // 检查是否已存在按钮
        if (commentItem.querySelector('.douyin-comment-block-btn')) {
            console.log('[抖音一键拉黑] 评论已存在拉黑按钮，跳过');
            return false;
        }

        const commentInfo = getCommentAuthorInfo(commentItem);
        if (!commentInfo || !commentInfo.secUid) {
            console.log('[抖音一键拉黑] 无法获取评论作者信息:', commentInfo);
            return false;
        }

        console.log('[抖音一键拉黑] 准备插入评论区按钮，用户信息:', commentInfo);

        const blockBtn = createCommentBlockButton(commentItem, commentInfo);
        const inserted = insertButtonToCommentItem(commentItem, blockBtn);

        if (inserted) {
            console.log('[抖音一键拉黑] 评论区按钮插入成功');
            return true;
        } else {
            console.log('[抖音一键拉黑] 评论区按钮插入失败');
            return false;
        }
    }

    // 将按钮插入到评论项中 - 重构版（插入到不喜欢按钮之后）
    function insertButtonToCommentItem(commentItem, blockBtn) {
        // 核心目标：将按钮插入到不喜欢按钮之后，在点赞/不喜欢容器内部
        // 根据 HTML 结构：
        // <div class="comment-item-stats-container">  <!-- 操作栏 -->
        //   <div class="I26W2ERo L2ptqwYp">  <!-- 点赞/踩容器 -->
        //     <p class="soEq5p_Y">...</p>  <!-- 点赞按钮 -->
        //     <p class="Gb0hN2DA">...</p>  <!-- 不喜欢按钮 -->
        //     <!-- 按钮应该插入到这里，在不喜欢按钮之后 -->
        //   </div>
        //   <div class="y8vae7Xx ztxZDhWP">...</div>  <!-- 分享按钮 -->
        //   <div class="dJVTtR1P">...</div>  <!-- 更多按钮 -->
        // </div>

        // 步骤1：查找操作栏容器（comment-item-stats-container）
        let actionBar = commentItem.querySelector('.comment-item-stats-container');

        // 如果没找到，尝试通过子元素反推
        if (!actionBar) {
            const likeOrDislikeBtn = commentItem.querySelector('[data-e2e="comment-like"], [data-e2e="comment-dislike"]');
            if (likeOrDislikeBtn) {
                let currentEl = likeOrDislikeBtn;
                for (let i = 0; i < 5 && currentEl; i++) {
                    currentEl = currentEl.parentElement;
                    if (!currentEl) break;

                    // 检查是否包含分享或更多按钮，确认是操作栏
                    const hasShare = currentEl.querySelector('[data-e2e="comment-share"]') ||
                                      currentEl.textContent.includes('分享');
                    const hasMore = currentEl.querySelector('[data-e2e="comment-more"]');

                    if ((hasShare || hasMore) && currentEl.children.length >= 3) {
                        actionBar = currentEl;
                        break;
                    }
                }
            }
        }

        // 步骤2：在操作栏中找到不喜欢按钮，将按钮插入到其后
        if (actionBar) {
            // 查找不喜欢按钮（优先使用 data-e2e，备选使用 class）
            let dislikeBtn = actionBar.querySelector('[data-e2e="comment-dislike"]');

            // 如果没找到，尝试通过 class 查找
            if (!dislikeBtn) {
                // 根据 HTML 结构，不喜欢按钮在第二个 p 元素中
                const likeDislikeContainer = actionBar.querySelector('.I26W2ERo, .L2ptqwYp') || actionBar.firstElementChild;
                if (likeDislikeContainer) {
                    // 查找第二个 p 元素（不喜欢按钮）
                    const pElements = likeDislikeContainer.querySelectorAll('p');
                    if (pElements.length >= 2) {
                        dislikeBtn = pElements[1]; // 第二个 p 是不喜欢按钮
                    }
                }
            }

            // 如果找到了不喜欢按钮，在其后插入
            if (dislikeBtn && dislikeBtn.parentElement) {
                const parent = dislikeBtn.parentElement;
                parent.insertBefore(blockBtn, dislikeBtn.nextSibling);
                console.log('[抖音一键拉黑] 按钮成功插入到不喜欢按钮之后');
                return true;
            }

            // 兜底：如果没找到不喜欢按钮，查找点赞按钮，在其后插入
            const likeBtn = actionBar.querySelector('[data-e2e="comment-like"]');
            if (likeBtn && likeBtn.parentElement) {
                const parent = likeBtn.parentElement;
                parent.insertBefore(blockBtn, likeBtn.nextSibling);
                console.log('[抖音一键拉黑] 按钮插入到点赞按钮之后');
                return true;
            }
        }

        // 步骤3：兜底方案 - 全局查找不喜欢按钮
        const globalDislikeBtn = commentItem.querySelector('[data-e2e="comment-dislike"]');
        if (globalDislikeBtn && globalDislikeBtn.parentElement) {
            const parent = globalDislikeBtn.parentElement;
            parent.insertBefore(blockBtn, globalDislikeBtn.nextSibling);
            console.log('[抖音一键拉黑] 按钮插入到不喜欢按钮之后（全局查找）');
            return true;
        }

        // 步骤4：最后兜底 - 查找点赞/不喜欢容器，在最后一个子元素后插入
        const likeDislikeContainer = commentItem.querySelector('.I26W2ERo, .L2ptqwYp');
        if (likeDislikeContainer) {
            // 查找不喜欢按钮（第二个 p 元素）
            const pElements = likeDislikeContainer.querySelectorAll('p');
            if (pElements.length >= 2) {
                likeDislikeContainer.insertBefore(blockBtn, pElements[1].nextSibling);
                console.log('[抖音一键拉黑] 按钮插入到不喜欢按钮之后（class查找）');
                return true;
            }
            // 如果只有一个 p 元素，在其后插入
            if (pElements.length === 1) {
                likeDislikeContainer.insertBefore(blockBtn, pElements[0].nextSibling);
                console.log('[抖音一键拉黑] 按钮插入到唯一按钮之后');
                return true;
            }
        }

        // 步骤5：最终兜底 - 直接添加到评论项的操作栏区域
        const anyActionEl = commentItem.querySelector('[data-e2e="comment-like"], [data-e2e="comment-dislike"]');
        if (anyActionEl) {
            let container = anyActionEl;
            for (let i = 0; i < 4 && container; i++) {
                const parent = container.parentElement;
                if (!parent) break;

                // 如果父元素包含多个子元素，在此容器内插入到当前元素之后
                if (parent.children.length >= 2) {
                    parent.appendChild(blockBtn);
                    console.log('[抖音一键拉黑] 按钮添加到容器内部末尾');
                    return true;
                }
                container = parent;
            }
        }

        // 步骤5：最终兜底 - 添加到评论项末尾
        commentItem.appendChild(blockBtn);
        console.log('[抖音一键拉黑] 按钮添加到评论项末尾（最终兜底）');
        return true;
    }

    // 获取评论区作者信息 - 增强版（360浏览器兼容性优化）
    function getCommentAuthorInfo(commentItem) {
        console.log('[抖音一键拉黑] 开始获取评论作者信息...');

        // 尝试多种选择器查找用户链接
        const userLinkSelectors = [
            // 高优先级选择器
            'a[href*="/user/"]',
            'a[href*="MS4wLj"]',
            '[data-e2e="comment-username"] a',
            '.comment-username a',
            // 头像区域的用户链接
            '.eyntNXip a[href*="/user/"]',
            '.comment-item-avatar a[href*="/user/"]',
            '[class*="avatar"] a[href*="/user/"]',
            // 通用选择器
            'a[class*="user"]',
            'a[class*="author"]',
            'a[class*="nickname"]',
            // 兜底选择器
            'a[href^="//www.douyin.com/user/"]',
            'a[href^="https://www.douyin.com/user/"]'
        ];

        let authorLink = null;
        let usedSelector = '';

        // 第一层：在当前元素内查找
        for (const selector of userLinkSelectors) {
            try {
                authorLink = commentItem.querySelector(selector);
                if (authorLink) {
                    usedSelector = selector;
                    console.log('[抖音一键拉黑] 找到用户链接，选择器:', selector);
                    break;
                }
            } catch (e) {
                console.log('[抖音一键拉黑] 选择器执行失败:', selector, e.message);
            }
        }

        // 第二层：在父元素中查找（处理嵌套结构）
        if (!authorLink) {
            let parent = commentItem.parentElement;
            for (let i = 0; i < 3 && parent; i++) {
                for (const selector of userLinkSelectors) {
                    try {
                        authorLink = parent.querySelector(selector);
                        if (authorLink) {
                            usedSelector = `父元素${i+1}层 ${selector}`;
                            console.log('[抖音一键拉黑] 在父元素中找到用户链接:', usedSelector);
                            break;
                        }
                    } catch (e) {}
                }
                if (authorLink) break;
                parent = parent.parentElement;
            }
        }

        // 第三层：通过文本内容匹配查找用户链接
        if (!authorLink) {
            const allLinks = commentItem.querySelectorAll('a');
            for (const link of allLinks) {
                const href = link.getAttribute('href') || '';
                if (href.includes('/user/') || href.includes('MS4wLj')) {
                    authorLink = link;
                    usedSelector = '文本匹配';
                    console.log('[抖音一键拉黑] 通过文本匹配找到用户链接');
                    break;
                }
            }
        }

        // 第四层：从data属性中获取
        if (!authorLink) {
            // 尝试从data属性获取secUid
            const dataSecUid = commentItem.getAttribute('data-sec-uid') ||
                              commentItem.getAttribute('data-user-sec-uid');
            if (dataSecUid && dataSecUid.includes('MS4wLj')) {
                console.log('[抖音一键拉黑] 从data属性获取到secUid:', dataSecUid);
                return { secUid: dataSecUid };
            }

            // 查找子元素中的data属性
            const elementsWithData = commentItem.querySelectorAll('[data-sec-uid], [data-user-sec-uid]');
            for (const el of elementsWithData) {
                const secUid = el.getAttribute('data-sec-uid') || el.getAttribute('data-user-sec-uid');
                if (secUid && secUid.includes('MS4wLj')) {
                    console.log('[抖音一键拉黑] 从子元素data属性获取到secUid:', secUid);
                    return { secUid: secUid };
                }
            }
        }

        // 处理找到的用户链接
        if (authorLink) {
            const href = authorLink.getAttribute('href') || '';
            console.log('[抖音一键拉黑] 用户链接href:', href);

            // 尝试多种方式提取secUid
            let secUid = null;

            // 方式1：标准匹配 /user/xxx
            const match = href.match(/\/user\/([^?\s]+)/);
            if (match) {
                secUid = match[1];
            }

            // 方式2：直接匹配MS4wLj开头的secUid
            if (!secUid) {
                const msMatch = href.match(/(MS4wLj[A-Za-z0-9_-]+)/);
                if (msMatch) {
                    secUid = msMatch[1];
                }
            }

            if (secUid) {
                const result = { secUid: secUid };

                // 尝试获取userId
                const uidMatch = href.match(/uid=(\d+)/);
                if (uidMatch) {
                    result.userId = uidMatch[1];
                }

                // 从data属性获取userId
                const userIdAttr = commentItem.querySelector('[data-user-id]');
                if (userIdAttr) {
                    result.userId = userIdAttr.getAttribute('data-user-id');
                }

                // 从当前元素获取userId
                if (!result.userId) {
                    result.userId = commentItem.getAttribute('data-user-id');
                }

                // 标记是否为视频作者
                try {
                    const authorSec = batchBlockState.authorSecUid || getCurrentVideoAuthorSecUid();
                    if (authorSec && authorSec === secUid) {
                        result.isAuthor = true;
                    }
                } catch (e) {}

                // 顺手提取昵称和头像（用于拉黑日志）
                try {
                    const nickEl = authorLink.querySelector('span') || authorLink;
                    if (nickEl && nickEl.textContent) {
                        result.nickname = (nickEl.textContent || '').trim().split(/\s/)[0] || '';
                    }
                    const avatarImg = commentItem.querySelector('img[class*="avatar"], img[alt*="头像"], img[class*="Avatar"]');
                    if (avatarImg && avatarImg.src) {
                        result.avatar = avatarImg.src;
                    }
                } catch (e) {}

                console.log('[抖音一键拉黑] 成功获取评论作者信息:', result);
                return result;
            } else {
                console.log('[抖音一键拉黑] 无法从href匹配secUid:', href);
            }
        } else {
            console.log('[抖音一键拉黑] 未找到用户链接，评论HTML:', commentItem.innerHTML.substring(0, 300));
        }

        // 最后一层：尝试从页面全局数据获取
        try {
            const win = unsafeWindow || window;
            if (win.__SSR_DATA__ && win.__SSR_DATA__.comments) {
                // 尝试匹配当前评论
                const commentText = commentItem.textContent?.substring(0, 50);
                if (commentText) {
                    console.log('[抖音一键拉黑] 尝试从SSR数据匹配评论:', commentText);
                    // 这里可以实现更复杂的匹配逻辑
                }
            }
        } catch (e) {}

        return null;
    }

    // 创建评论区拉黑按钮
    function createCommentBlockButton(commentItem, authorInfo) {
        const btn = document.createElement('div');
        btn.className = 'douyin-comment-block-btn';
        btn.dataset.blocked = 'false';
        btn.dataset.secUid = authorInfo.secUid || ''; // 存储secUid供批量模式使用
        // 视频作者评论标识：批量模式下跳过、停止后单独拉黑
        if (authorInfo.isAuthor) {
            btn.dataset.authorComment = 'true';
        }
        btn.title = '拉黑用户';
        btn.innerHTML = `
            <div class="block-icon">
                <svg class="icon" style="width: 1.5em;height: 1.5em;vertical-align: middle;fill: currentColor;overflow: hidden;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="4148"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z" fill="#ffffff" p-id="4149"></path></svg>
            </div>
        `;

            btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (!authorInfo || !authorInfo.secUid) {
                showToast('无法获取用户信息');
                return;
            }

            btn.style.pointerEvents = 'none';
            const isCurrentlyBlocked = btn.dataset.blocked === 'true';
            console.log('[抖音一键拉黑] 评论区按钮 - 当前拉黑状态:', isCurrentlyBlocked, '准备执行:', isCurrentlyBlocked ? '解除拉黑' : '拉黑');

            const result = await blockUser(authorInfo.secUid, isCurrentlyBlocked);
            console.log('[抖音一键拉黑] 评论区拉黑操作结果:', result);

            if (result && result.success) {
                console.log('[抖音一键拉黑] 评论区操作成功，新的拉黑状态:', result.isBlocked);

                if (result.isBlocked === true) {
                    markCommentBtnBlocked(btn);
                    showToast('已拉黑该用户');
                    // 拉黑后自动触发"不感兴趣"（仅对评论，且开关打开）—— 已注释：功能不完善
                    // 记录到拉黑日志
                    try {
                        const info = enrichAuthorInfo({
                            secUid: authorInfo.secUid,
                            userId: authorInfo.userId,
                            nickname: extractNicknameFromBtn(btn) || authorInfo.nickname,
                            avatar: extractAvatarFromBtn(btn) || authorInfo.avatar
                        });
                        recordBlockedUser(info, isCurrentlyBlocked ? 'manual-unblock' : 'manual');
                    } catch (e) {}
                    console.log('[抖音一键拉黑] 评论区按钮状态已更新为: 已拉黑');
                } else if (result.isBlocked === false) {
                    btn.dataset.blocked = 'false';
                    btn.classList.remove('blocked');
                    btn.title = '拉黑用户';
                    // 重置 SVG 填充色
                    try {
                        const svg = btn.querySelector('svg');
                        if (svg) {
                            const path = svg.querySelector('path');
                            if (path) path.setAttribute('fill', '#ffffff');
                        }
                    } catch (e) {}
                    showToast('已解除拉黑');
                    console.log('[抖音一键拉黑] 评论区按钮状态已更新为: 未拉黑');
                } else {
                    console.log('[抖音一键拉黑] 警告: 评论区isBlocked值异常:', result.isBlocked);
                }
            } else {
                console.log('[抖音一键拉黑] 评论区操作失败或结果异常:', result);
            }

            setTimeout(() => {
                btn.style.pointerEvents = 'auto';
            }, 1000);
        });

        // 记录批量/作者收尾拉黑时的用户信息
        if (authorInfo && authorInfo.secUid) {
            btn.dataset.nickname = authorInfo.nickname || '';
            btn.dataset.avatar = authorInfo.avatar || '';
        }

        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openBlockSettings();
        });

        return btn;
    }

    // 清理所有已存在的拉黑按钮（用于视频切换时）
    function cleanupOldButtons() {
        const oldButtons = document.querySelectorAll('.douyin-block-btn, .douyin-comment-block-btn');
        if (oldButtons.length > 0) {
            console.log('[抖音一键拉黑] 清理', oldButtons.length, '个旧按钮');
            oldButtons.forEach(btn => {
                try {
                    btn.remove();
                } catch (e) {
                    console.log('[抖音一键拉黑] 清理按钮失败:', e.message);
                }
            });
        }
    }

    // 从评论区按钮反向提取昵称/头像
    function extractNicknameFromBtn(btn) {
        if (!btn) return '';
        const item = btn.closest('[data-e2e="comment-item"], .comment-item');
        if (item) {
            const nickEl = item.querySelector('[data-e2e="comment-username"], .comment-username, a[href*="/user/"] span');
            if (nickEl) return (nickEl.textContent || '').trim();
        }
        return btn.dataset.nickname || '';
    }
    function extractAvatarFromBtn(btn) {
        if (!btn) return '';
        const item = btn.closest('[data-e2e="comment-item"], .comment-item');
        if (item) {
            const img = item.querySelector('img[class*="avatar"], img[class*="Avatar"], img[alt*="头像"]');
            if (img) return img.src || '';
        }
        return btn.dataset.avatar || '';
    }

    // 为所有互动区域插入按钮 - 重构版（基于 data-e2e 和 DOM 结构）
    // 核心原则：
    // 1. 通过头像链接 a[data-e2e="video-avatar"] 或包含 /user/ 的链接定位
    // 2. 向上遍历找到包含关注图标的容器作为互动区域
    // 3. 完全避免使用 class 选择器
    function insertButtonsForAll() {
        console.log('[抖音一键拉黑] 开始查找互动区域...');

        // 清理已处理标记，允许重新处理（用于动态加载的新视频）
        // 但保留按钮本身，避免闪烁
        const processedAreas = document.querySelectorAll('[data-block-btn-processed]');
        for (const area of processedAreas) {
            // 检查是否真的有按钮，如果没有则移除标记重新处理
            const panel = area.querySelector('[data-custom-inserted="block-btn"]');
            if (!panel) {
                area.removeAttribute('data-block-btn-processed');
            }
        }

        let allInteractionAreas = [];

        // 方法1：通过 data-e2e="video-avatar" 查找头像链接，然后向上找到互动区域
        const avatarLinks = document.querySelectorAll('a[data-e2e="video-avatar"]');
        console.log('[抖音一键拉黑] 找到', avatarLinks.length, '个头像链接（data-e2e="video-avatar"）');

        for (const link of avatarLinks) {
            // 向上遍历找到包含关注图标的容器
            let currentEl = link;
            let avatarBlock = null;
            for (let i = 0; i < 10 && currentEl; i++) {
                currentEl = currentEl.parentElement;
                if (!currentEl) break;

                // 检查是否包含关注图标
                const followIcon = currentEl.querySelector('[data-e2e="feed-follow-icon"]');
                if (followIcon) {
                    avatarBlock = currentEl;
                    break;
                }
            }

            if (avatarBlock) {
                // 找到头像容器后，获取其父节点（avatarContainer），再获取祖父节点（panel）
                // panel 才是与 AI 按钮同一层级的父容器
                const avatarContainer = avatarBlock.parentElement;
                if (avatarContainer) {
                    const panel = avatarContainer.parentElement;
                    if (panel && !allInteractionAreas.includes(panel)) {
                        // 验证面板是否包含点赞图标
                        const diggIcon = panel.querySelector('[data-e2e="video-player-digg"]');
                        if (diggIcon) {
                            allInteractionAreas.push(panel);
                        }
                    }
                }
            }
        }

        // 方法2：通过包含 /user/ 的链接查找（备选方案）
        if (allInteractionAreas.length === 0) {
            console.log('[抖音一键拉黑] 尝试通过用户链接查找互动区域...');
            const userLinks = document.querySelectorAll('a[href*="/user/"]');

            for (const link of userLinks) {
                const href = link.getAttribute('href') || '';
                // 确保是有效的用户链接
                if (!href.includes('MS4wLj') && !href.match(/\/user\/[^\/\s?]+/)) {
                    continue;
                }

                // 向上遍历找到包含关注图标的容器
                let currentEl = link;
                let avatarBlock = null;
                for (let i = 0; i < 10 && currentEl; i++) {
                    currentEl = currentEl.parentElement;
                    if (!currentEl) break;

                    // 检查是否包含关注图标
                    const followIcon = currentEl.querySelector('[data-e2e="feed-follow-icon"]');
                    if (followIcon) {
                        avatarBlock = currentEl;
                        break;
                    }
                }

                if (avatarBlock) {
                    // 找到头像容器后，获取其父节点（avatarContainer），再获取祖父节点（panel）
                    const avatarContainer = avatarBlock.parentElement;
                    if (avatarContainer) {
                        const panel = avatarContainer.parentElement;
                        if (panel && !allInteractionAreas.includes(panel)) {
                            // 验证面板是否包含点赞图标
                            const diggIcon = panel.querySelector('[data-e2e="video-player-digg"]');
                            if (diggIcon) {
                                allInteractionAreas.push(panel);
                            }
                        }
                    }
                }
            }
        }

        // 方法3：通过关注图标反向查找（兜底方案）
        if (allInteractionAreas.length === 0) {
            console.log('[抖音一键拉黑] 尝试通过关注图标反向查找...');
            const followIcons = document.querySelectorAll('[data-e2e="feed-follow-icon"]');

            for (const icon of followIcons) {
                // 向上遍历：关注图标 -> 头像容器 -> 头像容器父节点 -> 互动面板
                let currentEl = icon;
                for (let i = 0; i < 5 && currentEl; i++) {
                    currentEl = currentEl.parentElement;
                    if (!currentEl) break;

                    // 找到头像容器（包含关注图标的容器）
                    const followIconCheck = currentEl.querySelector('[data-e2e="feed-follow-icon"]');
                    if (followIconCheck && followIconCheck === icon) {
                        // 再往上两层找到互动面板
                        const avatarContainer = currentEl.parentElement;
                        if (avatarContainer) {
                            const panel = avatarContainer.parentElement;
                            if (panel && !allInteractionAreas.includes(panel)) {
                                // 检查是否包含点赞图标
                                const diggIcon = panel.querySelector('[data-e2e="video-player-digg"]');
                                if (diggIcon) {
                                    allInteractionAreas.push(panel);
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        }

        // 方法4：查找直播卡片（推荐页中"正在直播"的用户卡片）
        if (allInteractionAreas.length === 0) {
            console.log('[抖音一键拉黑] 尝试通过直播卡片查找互动区域...');
            const liveLinks = document.querySelectorAll('a[href*="live.douyin.com"]');
            for (const link of liveLinks) {
                const href = link.getAttribute('href') || '';
                if (!href.includes('room_id=') && !href.match(/live\.douyin\.com\/\d+/)) continue;

                let currentEl = link;
                for (let i = 0; i < 10 && currentEl; i++) {
                    currentEl = currentEl.parentElement;
                    if (!currentEl) break;

                    const followIcon = currentEl.querySelector('[data-e2e="feed-follow-icon"]');
                    if (followIcon) {
                        const avatarContainer = currentEl.parentElement;
                        if (avatarContainer) {
                            const panel = avatarContainer.parentElement;
                            if (panel && !allInteractionAreas.includes(panel)) {
                                const diggIcon = panel.querySelector('[data-e2e="video-player-digg"]');
                                if (diggIcon) {
                                    allInteractionAreas.push(panel);
                                    console.log('[抖音一键拉黑] 找到直播卡片互动区域');
                                }
                            }
                        }
                        break;
                    }
                }
            }
        }

        // 方法4也不限制 allInteractionAreas.length === 0，补充未覆盖的直播卡片
        {
            const liveLinks = document.querySelectorAll('a[href*="live.douyin.com"]');
            for (const link of liveLinks) {
                const href = link.getAttribute('href') || '';
                if (!href.includes('room_id=') && !href.match(/live\.douyin\.com\/\d+/)) continue;

                let currentEl = link;
                for (let i = 0; i < 10 && currentEl; i++) {
                    currentEl = currentEl.parentElement;
                    if (!currentEl) break;

                    const followIcon = currentEl.querySelector('[data-e2e="feed-follow-icon"]');
                    if (followIcon) {
                        const avatarContainer = currentEl.parentElement;
                        if (avatarContainer) {
                            const panel = avatarContainer.parentElement;
                            if (panel && !allInteractionAreas.includes(panel)) {
                                const diggIcon = panel.querySelector('[data-e2e="video-player-digg"]');
                                if (diggIcon) {
                                    allInteractionAreas.push(panel);
                                    console.log('[抖音一键拉黑] 补充找到直播卡片互动区域');
                                }
                            }
                        }
                        break;
                    }
                }
            }
        }

        console.log('[抖音一键拉黑] 找到', allInteractionAreas.length, '个有效互动区域');

        let insertedCount = 0;
        let skippedCount = 0;

        for (const area of allInteractionAreas) {
            const result = insertButtonForInteractionArea(area);
            if (result) {
                insertedCount++;
            } else if (area.querySelector('[data-custom-inserted="block-btn"]')) {
                skippedCount++;
            }
        }

        if (insertedCount > 0 || skippedCount > 0) {
            console.log('[抖音一键拉黑] 互动区域处理完成: 插入', insertedCount, '个, 跳过', skippedCount, '个');
        }

        return insertedCount;
    }

    // 为所有评论区插入按钮
    function insertButtonsForComments() {
        console.log('[抖音一键拉黑] 开始查找评论区...');

        // 支持多种评论区选择器 - 优先级排序（360浏览器兼容性优化）
        const selectors = [
            // 高优先级：带data-e2e属性的选择器（最稳定）
            '[data-e2e="comment-item"]',
            '.UuCzPLbi[data-e2e="comment-item"]',
            '[data-e2e="comment-list"] > div > div',
            '[data-e2e="comment-list"] [data-e2e="comment-item"]',
            // 中优先级：class选择器
            '.comment-mainContent',
            '.comment-item',
            '.iHMk75le',  // 抖音评论区外层容器
            '.eyntNXip',  // 评论区头像容器
            // 低优先级：模糊匹配
            '[class*="comment"] [class*="item"]',
            '[class*="Comment"]',
            '.comment',
            '.comment-content',
            '.B6JkCp0k',
            '.lC6iS6P0',
            // 兜底选择器：通用的评论相关元素
            '[class*="comment-main"]',
            '[class*="CommentItem"]',
            '[class*="commentItem"]'
        ];

        let commentItems = [];
        let usedSelector = '';
        let allPotentialItems = [];

        // 首先收集所有可能的选择器结果
        for (const selector of selectors) {
            try {
                const items = document.querySelectorAll(selector);
                if (items.length > 0) {
                    // 验证这些元素是否真的是评论（包含用户信息）
                    let validCount = 0;
                    for (const item of items) {
                        if (isValidCommentElement(item)) {
                            validCount++;
                        }
                    }

                    if (validCount > 0) {
                        allPotentialItems.push({
                            selector: selector,
                            items: items,
                            validCount: validCount
                        });
                    }
                }
            } catch (e) {
                console.log('[抖音一键拉黑] 选择器错误:', selector, e.message);
            }
        }

        // 选择最有效的选择器
        if (allPotentialItems.length > 0) {
            // 按有效评论数量排序，选择最多的
            allPotentialItems.sort((a, b) => b.validCount - a.validCount);
            const bestMatch = allPotentialItems[0];
            commentItems = bestMatch.items;
            usedSelector = bestMatch.selector;
            console.log('[抖音一键拉黑] 使用评论区选择器:', usedSelector, '找到', commentItems.length, '条评论，有效', bestMatch.validCount, '条');
        }

        if (commentItems.length === 0) {
            console.log('[抖音一键拉黑] 未找到任何评论区元素');
            return 0;
        }

        let insertedCount = 0;
        let skippedCount = 0;
        let failedCount = 0;

        for (let i = 0; i < commentItems.length; i++) {
            const item = commentItems[i];

            // 跳过无效的评论元素
            if (!isValidCommentElement(item)) {
                continue;
            }

            const result = insertButtonForComment(item);
            if (result === true) {
                insertedCount++;
            } else if (result === false) {
                // 检查是否因为按钮已存在
                if (item.querySelector('.douyin-comment-block-btn')) {
                    skippedCount++;
                } else {
                    failedCount++;
                }
            }
            // 顺手扫一遍关键词
            handleCommentBlockWord(item);
        }

        console.log('[抖音一键拉黑] 评论区处理完成: 插入', insertedCount, '个, 跳过', skippedCount, '个, 失败', failedCount, '个');

        return insertedCount;
    }

    // 提取评论文本（不包含作者昵称/位置等元数据）
    function extractCommentText(commentItem) {
        // 尝试用 .C7LroK_h/.WFJiGxr7 等结构定位
        const candidates = [
            '.WFJiGxr7',
            '.C7LroK_h',
            '.comment-content',
            '.comment-text',
            '[class*="commentContent"]',
            '[class*="CommentContent"]',
            '[class*="comment-text"]'
        ];
        for (const sel of candidates) {
            try {
                const el = commentItem.querySelector(sel);
                if (el && el.textContent) {
                    return el.textContent.trim();
                }
            } catch (e) {}
        }
        // 兜底：取整个评论项的 textContent 减去可能的"4小时前·安徽"尾巴
        return (commentItem.textContent || '').trim();
    }

    // 检查评论文本是否包含屏蔽词
    function commentTextMatchesBlockWord(text, wordList) {
        if (!text || !wordList || wordList.length === 0) return null;
        for (const word of wordList) {
            const w = (word || '').trim();
            if (!w) continue;
            if (text.includes(w)) return w;
        }
        return null;
    }

    // 应用屏蔽词到一条评论（隐藏或仅标记）
    function applyBlockWordToComment(commentItem, matchedWord) {
        if (!commentItem || !commentItem.isConnected) return;
        if (commentItem.dataset.dyBlockWordApplied === '1') return;
        commentItem.dataset.dyBlockWordApplied = '1';
        commentItem.dataset.dyBlockWord = matchedWord;
        if (hideCommentsOnBlockWord) {
            commentItem.style.setProperty('display', 'none', 'important');
        } else {
            commentItem.style.setProperty('outline', '1px dashed #555', 'important');
        }
    }

    // 处理一条评论的关键词命中（命中后按“命中后隐藏/关键词自动拉黑”开关分别处理）
    async function handleCommentBlockWord(commentItem) {
        if (!commentItem || commentItem.dataset.dyBlockWordHandled === '1') return;
        // 隐藏与拉黑都关闭时无需处理
        if (!blockWordEnabled && !hideCommentsOnBlockWord) return;
        if (!blockWords || blockWords.length === 0) return;

        const text = extractCommentText(commentItem);
        const matched = commentTextMatchesBlockWord(text, blockWords);
        if (!matched) return;

        applyBlockWordToComment(commentItem, matched);
        commentItem.dataset.dyBlockWordHandled = '1';

        // 仅当“关键词自动拉黑”开启时才拉黑用户（不弹 toast 避免刷屏）
        if (!blockWordEnabled) return;
        const info = getCommentAuthorInfo(commentItem);
        if (info && info.secUid) {
            const processedKey = 'kw:' + info.secUid;
            if (batchBlockState.processedUids.has(processedKey)) return;
            batchBlockState.processedUids.add(processedKey);
            try {
                const result = await blockUser(info.secUid, false, true);
                if (result && result.success) {
                    recordBlockedUser(info, 'keyword:' + matched);
                    // 同步按钮状态
                    const btn = commentItem.querySelector('.douyin-comment-block-btn');
                    if (btn) markCommentBtnBlocked(btn);
                }
            } catch (e) {}
        }
    }

    // 批量处理当前所有评论的关键词
    function processAllCommentsForBlockWord() {
        if (!blockWordEnabled && !hideCommentsOnBlockWord) return;
        if (!blockWords || blockWords.length === 0) return;
        const items = document.querySelectorAll('[data-e2e="comment-item"]');
        items.forEach(handleCommentBlockWord);
    }

    // 处理一条弹幕的关键词命中（按“命中后隐藏/关键词自动拉黑”开关分别处理）
    // 弹幕与评论结构差异大：弹幕是数字 userId，评论是 sec_uid，所以独立实现
    async function handleDanmuBlockWord(danmuEl) {
        if (!danmuEl || danmuEl.dataset.dyBlockWordHandled === '1') return;
        // 隐藏与拉黑都关闭时无需处理
        if (!blockWordEnabled && !hideCommentsOnBlockWord) return;
        if (!blockWords || blockWords.length === 0) return;
        if (!isValidDanmuElement(danmuEl)) return;

        const info = getDanmuAuthorInfo(danmuEl);
        const text = info.text;
        if (!text) return;

        const matched = commentTextMatchesBlockWord(text, blockWords);
        if (!matched) return;

        // 标记为已处理（无论后续拉黑成功与否，避免重复触发）
        danmuEl.dataset.dyBlockWordHandled = '1';
        danmuEl.dataset.dyBlockWord = matched;
        danmuEl.dataset.dyBlockWordApplied = '1';

        // 视觉：开启“命中后隐藏”则隐藏，否则加虚框标记
        if (hideCommentsOnBlockWord) {
            // 多重隐藏样式确保弹幕被完全隐藏
            danmuEl.style.setProperty('display', 'none', 'important');
            danmuEl.style.setProperty('visibility', 'hidden', 'important');
            danmuEl.style.setProperty('opacity', '0', 'important');
            danmuEl.style.setProperty('pointer-events', 'none', 'important');
        } else {
            danmuEl.style.setProperty('outline', '1px dashed #555', 'important');
        }

        // 仅当“关键词自动拉黑”开启时才拉黑（弹幕是数字 userId，先转 sec_uid）
        if (!blockWordEnabled) return;
        if (!info.userId) return;
        try {
            const sec = await resolveDanmuUserToSecUid(info.userId);
            if (!sec) return;
            const processedKey = 'danmu-kw:' + sec;
            if (batchBlockState.processedUids.has(processedKey)) return;
            batchBlockState.processedUids.add(processedKey);

            const result = await blockUser(sec, false, true);
            if (result && result.success) {
                // 修复：使用正确的昵称和类型
                const nickname = info.nickname || info.userId || ('uid_' + info.userId);
                recordBlockedUser(enrichAuthorInfo({
                    secUid: sec,
                    nickname: nickname
                }), '弹幕');
                // 同步弹幕按钮的"已拉黑"态
                const btn = danmuEl.querySelector('.douyin-danmu-block-btn');
                if (btn) {
                    console.log('[抖音一键拉黑] 关键词拉黑后同步按钮状态:', btn.dataset.danmuId, '设置 blocked=true');
                    btn.title = '已拉黑';
                    btn.dataset.blocked = 'true';
                }
            }
        } catch (e) {}
    }

    // 批量处理弹幕的关键词（在按钮已插入后调用）
    function processAllDanmuForBlockWord() {
        if (!blockWordEnabled && !hideCommentsOnBlockWord) return;
        if (!blockWords || blockWords.length === 0) return;
        // 不依赖自动生成的 class，仅用稳定的数据属性定位弹幕元素
        const items = document.querySelectorAll('[data-danmu-id], [data-danmaku-user-id]');
        items.forEach(handleDanmuBlockWord);
    }

    // 处理弹幕关键词命中（不隐藏弹幕版本：只加虚框，拉黑与否取决于“关键词自动拉黑”）
    async function handleDanmuBlockWordNoHide(danmuEl) {
        if (!danmuEl || danmuEl.dataset.dyBlockWordHandled === '1') return;
        // 隐藏与拉黑都关闭时无需处理
        if (!blockWordEnabled && !hideCommentsOnBlockWord) return;
        if (!blockWords || blockWords.length === 0) return;
        if (!isValidDanmuElement(danmuEl)) return;

        const info = getDanmuAuthorInfo(danmuEl);
        const text = info.text;
        if (!text) return;

        const matched = commentTextMatchesBlockWord(text, blockWords);
        if (!matched) return;

        // 标记为已处理
        danmuEl.dataset.dyBlockWordHandled = '1';
        danmuEl.dataset.dyBlockWord = matched;
        danmuEl.dataset.dyBlockWordApplied = '1';

        // 只加虚框，不隐藏
        danmuEl.style.setProperty('outline', '1px dashed #555', 'important');

        // 仅当“关键词自动拉黑”开启时才拉黑（弹幕是数字 userId，先转 sec_uid）
        if (!blockWordEnabled) return;
        if (!info.userId) return;
        try {
            const sec = await resolveDanmuUserToSecUid(info.userId);
            if (!sec) return;
            const processedKey = 'danmu-kw:' + sec;
            if (batchBlockState.processedUids.has(processedKey)) return;
            batchBlockState.processedUids.add(processedKey);

            const result = await blockUser(sec, false, true);
            if (result && result.success) {
                recordBlockedUser(enrichAuthorInfo({
                    secUid: sec,
                    nickname: info.nickname || ('uid_' + info.userId)
                }), '弹幕:' + matched);
                // 同步弹幕按钮的"已拉黑"态
                const btn = danmuEl.querySelector('.douyin-danmu-block-btn');
                if (btn) {
                    console.log('[抖音一键拉黑] 关键词拉黑后同步按钮状态:', btn.dataset.danmuId, '设置 blocked=true');
                    btn.title = '已拉黑';
                    btn.dataset.blocked = 'true';
                }
            }
        } catch (e) {}
    }

    // 扫描弹幕数据列表（danmakuUserMap）中的屏蔽词：
    // 处理已加载在弹幕数据中、但 DOM 元素已滚走/未渲染的弹幕，命中后同样隐藏/拉黑。
    // 这样即使弹幕已经滚动离开屏幕，添加屏蔽词后仍能触发屏蔽。
    async function processDanmakuDataListForBlockWord() {
        // 隐藏与拉黑都关闭时无需处理
        if (!blockWordEnabled && !hideCommentsOnBlockWord) return;
        if (!blockWords || blockWords.length === 0) return;
        if (danmakuUserMap.size === 0) return;

        let matchedCount = 0;
        for (const [danmuId, info] of danmakuUserMap) {
            // 该条弹幕数据已被处理过（命中屏蔽词），避免重复拉黑
            if (info._kwProcessed) continue;
            const text = info.text || '';
            if (!text) continue;
            const matched = commentTextMatchesBlockWord(text, blockWords);
            if (!matched) continue;

            info._kwProcessed = true;
            matchedCount++;

            // 1) 若弹幕 DOM 元素还在页面上，走 DOM 处理（隐藏/虚框 + 可选拉黑）
            let domEl = null;
            if (danmuId) domEl = document.querySelector('[data-danmu-id="' + String(danmuId).replace(/["\\]/g, '\\$&') + '"]');
            if (!domEl && info.userId) domEl = document.querySelector('[data-danmaku-user-id="' + String(info.userId).replace(/["\\]/g, '\\$&') + '"]');

            if (domEl) {
                if (hideCommentsOnBlockWord) {
                    handleDanmuBlockWord(domEl);
                } else {
                    handleDanmuBlockWordNoHide(domEl);
                }
                continue;
            }

            // 2) DOM 已不存在，无可隐藏内容，仅当“关键词自动拉黑”开启时才从数据列表拉黑该用户
            if (!blockWordEnabled) continue;
            if (!info.userId) continue;
            try {
                const sec = info.secUid || await resolveDanmuUserToSecUid(info.userId);
                if (!sec) continue;
                const processedKey = 'danmu-kw:' + sec;
                if (batchBlockState.processedUids.has(processedKey)) continue;
                batchBlockState.processedUids.add(processedKey);
                const result = await blockUser(sec, false, true);
                if (result && result.success) {
                    recordBlockedUser(enrichAuthorInfo({
                        secUid: sec,
                        nickname: info.nickname || ('uid_' + info.userId)
                    }), '弹幕:' + matched);
                }
            } catch (e) {}
        }

        if (matchedCount > 0) {
            console.log('[抖音一键拉黑] 弹幕数据列表屏蔽词命中:', matchedCount, '条');
        }
    }

    // 验证元素是否是有效的评论元素（包含用户信息）
    function isValidCommentElement(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) {
            return false;
        }

        // 检查是否包含用户链接
        const hasUserLink = element.querySelector('a[href*="/user/"]') !== null ||
                           element.querySelector('a[href*="MS4wLj"]') !== null;

        // 检查是否包含评论内容
        const hasContent = element.textContent && element.textContent.trim().length > 0;

        // 检查是否是按钮本身（避免重复处理）
        const isButton = element.classList && (
            element.classList.contains('douyin-comment-block-btn') ||
            element.classList.contains('douyin-block-btn')
        );

        return hasUserLink && hasContent && !isButton;
    }

    // 验证元素是否是有效的弹幕元素（含 data-danmaku-user-id / data-danmu-id）
    function isValidDanmuElement(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
        if (element.classList && (
            element.classList.contains('douyin-comment-block-btn') ||
            element.classList.contains('douyin-block-btn') ||
            element.classList.contains('douyin-danmu-block-btn')
        )) return false;
        const userId = element.getAttribute('data-danmaku-user-id');
        const danmuId = element.getAttribute('data-danmu-id');
        if (!userId && !danmuId) return false;
        const textEl = element.querySelector('.danMuText, .CX7YtMrf');
        return !!(textEl && (textEl.textContent || '').trim());
    }

    // 从弹幕元素提取用户信息
    function getDanmuAuthorInfo(danmuEl) {
        const userId = danmuEl.getAttribute('data-danmaku-user-id') || '';
        const danmuId = danmuEl.getAttribute('data-danmu-id') || '';
        const textEl = danmuEl.querySelector('.danMuText, .CX7YtMrf');
        const text = textEl ? (textEl.textContent || '').trim() : '';
        const isAuthor = danmuEl.getAttribute('data-is-danmu-author') === 'true';

        // 优先使用拦截到的弹幕数据
        if (danmuId && danmakuUserMap.has(danmuId)) {
            const cachedInfo = danmakuUserMap.get(danmuId);
            return {
                userId: cachedInfo.userId || userId,
                danmuId: danmuId,
                secUid: cachedInfo.secUid || '',
                nickname: cachedInfo.nickname || text.slice(0, 30),
                text: cachedInfo.text || text,
                isAuthor: isAuthor
            };
        }

        return {
            userId: userId,
            danmuId: danmuId,
            secUid: '',
            nickname: text.slice(0, 30),
            text: text,
            isAuthor: isAuthor
        };
    }

    // 给单条弹幕创建迷你拉黑按钮
    function createDanmuBlockButton(danmuEl, danmuInfo) {
        const btn = document.createElement('div');
        btn.className = 'douyin-danmu-block-btn';
        btn.title = '拉黑该弹幕用户';
        btn.dataset.danmuUserId = danmuInfo.userId || '';
        btn.dataset.danmuId = danmuInfo.danmuId || '';
        btn.dataset.blocked = 'false'; // 初始状态为未拉黑

        console.log('[抖音一键拉黑] 创建弹幕按钮:', danmuInfo.danmuId, 'blocked=', btn.dataset.blocked);
        console.log('[抖音一键拉黑] 按钮初始状态检查 - dataset.blocked:', btn.dataset.blocked, '类型:', typeof btn.dataset.blocked);

        // 使用更醒目的图标和样式 - 初始状态为白色，悬停时变红
        btn.innerHTML = `
            <svg viewBox="0 0 1024 1024" width="14" height="14" style="fill:#ffffff;vertical-align:middle;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.5));transition:fill 0.2s ease;">
                <path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z"/>
            </svg>
        `;

        // 确保按钮样式正确应用 - 初始状态为未拉黑（不透明）
        btn.style.cssText = `
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            padding: 2px 4px !important;
            border-radius: 4px !important;
            background: rgba(0,0,0,0.6) !important;
            transition: all 0.2s ease !important;
            margin: 0 4px !important;
            vertical-align: middle !important;
            line-height: 1 !important;
            pointer-events: auto !important;
            position: relative !important;
            z-index: 9999 !important;
            border: 1px solid rgba(255,68,68,0.5) !important;
            opacity: 1 !important;
            visibility: visible !important;
            min-width: 20px !important;
            min-height: 20px !important;
        `;

        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const userId = btn.dataset.danmuUserId;
            const danmuId = btn.dataset.danmuId;
            if (!userId) {
                showToast('弹幕用户 ID 缺失');
                return;
            }
            btn.style.pointerEvents = 'none';
            try {
                // 优先使用拦截到的 secUid
                let secUid = danmuInfo.secUid;
                if (!secUid && danmuId && danmakuUserMap.has(danmuId)) {
                    secUid = danmakuUserMap.get(danmuId).secUid;
                }
                // 如果没有拦截到，再调用接口获取
                if (!secUid) {
                    secUid = await resolveDanmuUserToSecUid(userId);
                }
                if (!secUid) {
                    showToast('无法获取该用户 sec_uid（可能接口受限）');
                    btn.style.pointerEvents = 'auto';
                    return;
                }
                const result = await blockUser(secUid, false, true);
                if (result && result.success) {
                    btn.title = '已拉黑';
                    btn.dataset.blocked = 'true';
                    // 修复：使用正确的昵称和类型
                    const nickname = danmuInfo.nickname || danmuInfo.userId || ('uid_' + userId);
                    recordBlockedUser(enrichAuthorInfo({ secUid: secUid, nickname: nickname }), '弹幕');
                    showToast('已拉黑该弹幕用户');
                } else {
                    showToast('拉黑失败');
                }
            } catch (err) {
                console.error('[抖音一键拉黑] 弹幕拉黑异常:', err);
                showToast('拉黑失败：' + (err && err.message ? err.message : '未知'));
            } finally {
                btn.style.pointerEvents = 'auto';
            }
        });
        return btn;
    }

    // 把抖音的 numeric userId 转成 sec_uid（轻量接口）
    async function resolveDanmuUserToSecUid(userId) {
        if (!userId) return null;
        if (/^MS4wLj/.test(userId)) return userId; // 已是 sec_uid
        // 优先从直播间 WS 缓存查
        try {
            for (const [nick, info] of liveCommentUserMap.entries()) {
                if (info && info.userId === userId && info.secUid) {
                    return info.secUid;
                }
            }
        } catch (e) {}
        // 调抖音用户信息接口：https://www.douyin.com/aweme/v1/web/user/profile/other/
        try {
            const sec = await fetchUserSecUidByUserId(userId);
            if (sec) return sec;
        } catch (e) {}
        return null;
    }

    // 通过 userId (数字) 调抖音用户 profile 接口拿 sec_uid
    async function fetchUserSecUidByUserId(userId) {
        if (!userId) return null;
        const params = new URLSearchParams({
            aid: '6383',
            app_name: 'douyin_web',
            live_id: '1',
            device_platform: 'web',
            language: 'zh-CN',
            cookie_enabled: 'true',
            screen_width: String(window.screen.width || 1920),
            screen_height: String(window.screen.height || 1080),
            browser_language: navigator.language || 'zh-CN',
            browser_platform: navigator.platform || 'Win32',
            browser_name: 'Chrome',
            browser_version: getBrowserVersion(),
            os_name: 'Windows',
            os_version: '10',
            msToken: generateMsToken(),
            sec_user_id: '',
            publish_video_strategy_type: '2',
            source: 'publish',
            user_id: String(userId)
        });
        const url = 'https://www.douyin.com/aweme/v1/web/user/profile/other/?' + params.toString();
        return new Promise((resolve) => {
            try {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url: url,
                    headers: {
                        'Accept': 'application/json, text/plain, */*',
                        'Referer': window.location.href,
                        'Cookie': document.cookie
                    },
                    timeout: 8000,
                    onload: function (resp) {
                        try {
                            const data = JSON.parse(resp.responseText || '{}');
                            const u = (data && data.user) || (data && data.data && data.data.user) || null;
                            if (u && (u.sec_uid || u.secUid)) {
                                resolve(u.sec_uid || u.secUid);
                                return;
                            }
                        } catch (e) {}
                        resolve(null);
                    },
                    onerror: function () { resolve(null); },
                    ontimeout: function () { resolve(null); }
                });
            } catch (e) { resolve(null); }
        });
    }

    // 把拉黑按钮插入到弹幕元素外部（fixed定位，避免触发弹幕删除）
    function insertButtonToDanmu(danmuEl, btn) {
        if (!danmuEl) return false;

        // 检查是否已有按钮
        const danmuId = btn.dataset.danmuId;
        const existingBtn = document.querySelector('.douyin-danmu-block-btn-external[data-danmu-id="' + danmuId + '"]');
        if (existingBtn) return false;

        // 获取弹幕元素的位置
        const rect = danmuEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;

        // 将按钮标记为外部按钮
        btn.classList.add('douyin-danmu-block-btn-external');
        // 只显示图标，不显示按钮轮廓
        btn.style.cssText = `
            position: fixed !important;
            left: ${rect.right + 2}px !important;
            top: ${rect.top + (rect.height - 16) / 2}px !important;
            width: 16px !important;
            height: 16px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            z-index: 99999 !important;
            background: transparent !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            opacity: 1 !important;
            visibility: visible !important;
            pointer-events: auto !important;
        `;

        // 修改图标样式 - 根据状态设置颜色
        const isBlocked = btn.dataset.blocked === 'true';
        const svg = btn.querySelector('svg');
        if (svg) {
            svg.style.cssText = `
                width: 16px !important;
                height: 16px !important;
                fill: ${isBlocked ? '#888888' : '#ff4444'} !important;
                filter: drop-shadow(0 1px 2px rgba(0,0,0,0.8)) !important;
            `;
        }

        // 将按钮插入到 body 中
        document.body.appendChild(btn);
        console.log('[抖音一键拉黑] 按钮插入到外部（fixed定位，仅图标）:', danmuId);

        // 监听弹幕元素位置变化，更新按钮位置
        const updatePosition = () => {
            const newRect = danmuEl.getBoundingClientRect();
            if (newRect.width === 0 || newRect.height === 0) {
                btn.remove();
                return;
            }
            btn.style.left = (newRect.right + 2) + 'px';
            btn.style.top = (newRect.top + (newRect.height - 16) / 2) + 'px';
        };

        // 使用 requestAnimationFrame 定期更新位置
        let rafId;
        const animate = () => {
            updatePosition();
            rafId = requestAnimationFrame(animate);
        };
        animate();

        // 清理函数
        btn._cleanup = () => {
            if (rafId) cancelAnimationFrame(rafId);
        };

        return true;
    }

    // 为弹幕按钮添加事件阻止冒泡（防止鼠标悬停时弹幕消失）
    function addDanmuBtnEventBlockers(btn) {
        const events = ['mouseenter', 'mouseleave', 'mouseover', 'mouseout', 'mousemove', 'mousedown', 'mouseup', 'click'];
        events.forEach(eventName => {
            btn.addEventListener(eventName, (e) => {
                e.stopPropagation();
                e.preventDefault();
            }, true);
        });
    }

    // 处理页面所有可见弹幕
    function processAllDanmu() {
        // 检查是否需要处理弹幕（拉黑按钮、右键跳转、屏蔽词任一开启即处理）
        const needProcessDanmu = enableDanmuBlock || enableDanmuRightClick || ((blockWordEnabled || hideCommentsOnBlockWord) && blockWords && blockWords.length > 0);
        if (!needProcessDanmu) return;

        // 不依赖自动生成的 class（如 jnuqoLJD/wkm0V7Bd 等），仅用稳定的数据属性定位弹幕元素
        const items = document.querySelectorAll('[data-danmu-id], [data-danmaku-user-id]');
        let processedCount = 0;
        let skippedCount = 0;

        items.forEach((el) => {
            if (!isValidDanmuElement(el)) return;

            // 为弹幕元素添加右键事件（如果还没有添加且功能开启）
            if (enableDanmuRightClick && !el.dataset.dyRightClickAdded) {
                el.dataset.dyRightClickAdded = 'true';
                // 使用捕获阶段监听，确保能拦截到事件
                el.addEventListener('contextmenu', async (e) => {
                    console.log('[抖音一键拉黑] 弹幕右键事件触发', el);
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    const info = getDanmuAuthorInfo(el);
                    console.log('[抖音一键拉黑] 弹幕用户信息:', info);

                    // 优先使用拦截到的 secUid
                    let secUid = info.secUid;
                    if (!secUid && info.danmuId && danmakuUserMap.has(info.danmuId)) {
                        secUid = danmakuUserMap.get(info.danmuId).secUid;
                    }
                    // 如果没有拦截到，再调用接口获取
                    if (!secUid && info.userId) {
                        showToast('正在获取用户信息...');
                        secUid = await resolveDanmuUserToSecUid(info.userId);
                    }

                    if (secUid) {
                        // 使用 secUid 跳转到用户主页
                        console.log('[抖音一键拉黑] 跳转用户主页(secUid):', secUid);
                        window.open(`https://www.douyin.com/user/${secUid}`, '_blank');
                    } else {
                        showToast('无法获取用户secUid信息');
                    }
                }, true); // 使用捕获阶段
            }

            // ===== 屏蔽词检测：独立于弹幕拉黑按钮/右键开关，始终生效 =====
            // “命中后隐藏”或“关键词自动拉黑”任一开启即检测
            if ((blockWordEnabled || hideCommentsOnBlockWord) && blockWords && blockWords.length > 0 && !el.dataset.dyBlockWordHandled) {
                const bwInfo = getDanmuAuthorInfo(el);
                if (bwInfo.text && commentTextMatchesBlockWord(bwInfo.text, blockWords)) {
                    if (hideCommentsOnBlockWord) {
                        // handleDanmuBlockWord 内部会：标记已处理 + 完全隐藏 + （按开关）异步拉黑
                        handleDanmuBlockWord(el);
                        processedCount++;
                        return; // 已隐藏，不插入按钮
                    } else {
                        // 不隐藏版本：加虚框 + （按开关）异步拉黑
                        handleDanmuBlockWordNoHide(el);
                    }
                }
            }

            // 如果弹幕拉黑按钮功能关闭，跳过按钮插入逻辑
            if (!enableDanmuBlock) return;

            // 检查是否已有按钮（使用更精确的选择器）
            const existingBtn = el.querySelector(':scope > .douyin-danmu-block-btn, :scope > * > .douyin-danmu-block-btn, :scope > .Jv2QcCOl > .douyin-danmu-block-btn, :scope > .mSHxEcv0 > .douyin-danmu-block-btn');
            if (existingBtn) {
                skippedCount++;
                return;
            }

            const info = getDanmuAuthorInfo(el);
            if (!info.userId) {
                console.warn('[抖音一键拉黑] 弹幕元素缺少 userId:', el);
                return;
            }

            const btn = createDanmuBlockButton(el, info);
            const inserted = insertButtonToDanmu(el, btn);
            if (inserted) {
                processedCount++;
            }
        });

        if (processedCount > 0 || skippedCount > 0) {
            console.log(`[抖音一键拉黑] 处理弹幕: ${processedCount} 个已处理, ${skippedCount} 个已跳过, 总计 ${items.length} 个`);
        }
    }

    // 为视频详情页面插入拉黑按钮
    function insertButtonForVideoDetailPage() {
        // 检查视频详情功能是否开启
        if (!enableVideoDetailBlock) return 0;

        if (!isVideoDetailPage()) {
            return 0;
        }

        const authorInfo = getAuthorInfoFromVideoDetailPage();
        if (!authorInfo || !authorInfo.secUid) {
            return 0;
        }

        return insertVideoDetailBlockButton(authorInfo);
    }

    // 视频详情页插入拉黑按钮
    function insertVideoDetailBlockButton(authorInfo) {
        const existingBtn = document.querySelector('.douyin-video-detail-block-btn');
        if (existingBtn) {
            return 0;
        }

        const btn = document.createElement('div');
        btn.className = 'douyin-video-detail-block-btn';
        btn.dataset.blocked = 'false';
        btn.title = '拉黑用户';
        btn.innerHTML = `
            <div class="block-icon">
                <svg class="icon" style="width: 1em;height: 1em;vertical-align: middle;fill: currentColor;overflow: hidden;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="4148"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z" fill="#252424" p-id="4149"></path></svg>
            </div>
        `;

        btn.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            width: 36px;
            height: 36px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 50%;
            cursor: pointer;
            color: rgba(255, 255, 255, 0.85);
            transition: all 0.2s;
        `;

        btn.addEventListener('mouseenter', () => {
            if (btn.dataset.blocked === 'true') {
                btn.style.color = '#ff4d6d';
            } else {
                btn.style.color = '#fff';
            }
        });

        btn.addEventListener('mouseleave', () => {
            if (btn.dataset.blocked === 'true') {
                btn.style.color = '#fe2c55';
            } else {
                btn.style.color = 'rgba(255, 255, 255, 0.85)';
            }
        });

        btn.addEventListener('click', async () => {
            btn.style.pointerEvents = 'none';
            const isCurrentlyBlocked = btn.dataset.blocked === 'true';
            const result = await blockUser(authorInfo.secUid, isCurrentlyBlocked);

            if (result.success) {
                if (result.isBlocked) {
                    btn.dataset.blocked = 'true';
                    btn.style.color = '#fe2c55';
                    btn.title = '已拉黑';
                    showToast('已拉黑该用户');
                    // 记录到拉黑日志（视频详情页作者）
                    try {
                        recordBlockedUser(enrichAuthorInfo({
                            secUid: authorInfo.secUid,
                            userId: authorInfo.userId,
                            nickname: authorInfo.nickname || ''
                        }), 'video-author');
                    } catch (e) {}
                    // 拉黑后自动"不感兴趣"（仅对视频详情页作者）—— 已注释：功能不完善
                    // 视频不感兴趣藏在「更多」菜单里，自动打开菜单会跳页/拉黑按钮消失
                } else {
                    btn.dataset.blocked = 'false';
                    btn.style.color = 'rgba(255, 255, 255, 0.85)';
                    btn.title = '拉黑用户';
                    showToast('已解除拉黑');
                }
            }

            setTimeout(() => {
                btn.style.pointerEvents = 'auto';
            }, 1000);
        });

        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openBlockSettings();
        });

        const shareBtn = document.querySelector('.efAlTMqD') || document.querySelector('[class*="share"]') || document.querySelector('[data-e2e*="share"]');
        if (shareBtn && shareBtn.parentElement) {
            shareBtn.parentElement.insertBefore(btn, shareBtn.nextSibling);
            return 1;
        }

        const interactionArea = document.querySelector('.EHfFajzd') || document.querySelector('[class*="interaction"]');
        if (interactionArea) {
            interactionArea.appendChild(btn);
            return 1;
        }

        const videoContainer = document.querySelector('.video-detail-container') || document.querySelector('.player-container');
        if (videoContainer) {
            videoContainer.appendChild(btn);
            return 1;
        }

        return 0;
    }

    // 查找直播间聊天消息DOM元素
    function findLiveChatMessageElements() {
        // 策略1：精确选择器（当前抖音版本确认有效）
        const selectors = ['.webcast-chatroom___item', '.webcast-chatroom___item_new'];
        for (const sel of selectors) {
            try {
                const items = document.querySelectorAll(sel);
                if (items.length > 0) {
                    console.log('[抖音拉黑] 通过选择器找到聊天消息:', sel, items.length, '条');
                    return Array.from(items);
                }
            } catch (e) {}
        }

        // 策略2：部分匹配
        const partialSelectors = ['[class*="chatroom___item"]', '[class*="chat-room"]'];
        for (const sel of partialSelectors) {
            try {
                const items = document.querySelectorAll(sel);
                if (items.length > 0) {
                    console.log('[抖音拉黑] 通过部分匹配找到聊天消息:', sel, items.length, '条');
                    return Array.from(items);
                }
            } catch (e) {}
        }

        // 策略3：查找聊天区域滚动容器，取其直接子元素中的 .webcast-chatroom___item
        const scrollContainers = [];
        document.querySelectorAll('div').forEach(div => {
            try {
                const s = window.getComputedStyle(div);
                if ((s.overflowY === 'scroll' || s.overflowY === 'auto' || s.overflowY === 'hidden') &&
                    div.children.length >= 2) {
                    scrollContainers.push(div);
                }
            } catch (e) {}
        });
        scrollContainers.sort((a, b) => b.children.length - a.children.length);
        for (const container of scrollContainers) {
            const chatItems = container.querySelectorAll('.webcast-chatroom___item, [class*="chatroom___item"]');
            if (chatItems.length >= 2) {
                console.log('[抖音拉黑] 滚动容器内找到聊天消息:', chatItems.length, '条');
                return Array.from(chatItems);
            }
        }

        console.log('[抖音拉黑] 未找到聊天消息元素');
        return [];
    }

    // 为直播间评论区插入拉黑按钮
    function insertButtonsForLiveStreamComments() {
        if (!isLiveStreamPage()) {
            return 0;
        }

        const commentItems = findLiveChatMessageElements();
        console.log('[抖音拉黑] 扫描直播间评论区, 找到', commentItems.length, '条消息');

        let insertedCount = 0;

        for (const item of commentItems) {
            if (item.querySelector('.live-block-btn')) continue;

            const userInfo = getLiveStreamUserInfo(item);
            if (!userInfo || !userInfo.nickname) continue;

            const btn = createLiveCommentBlockBtn(userInfo);
            if (!btn) continue;

            // 插入到 .NkS2Invn 容器的最前面
            let inserted = false;
            const nkContainer = item.querySelector('.NkS2Invn');
            if (nkContainer) {
                nkContainer.insertBefore(btn, nkContainer.firstChild);
                inserted = true;
            }
            // 兜底：插入到消息元素的开头
            if (!inserted && item.firstChild) {
                item.insertBefore(btn, item.firstChild);
                inserted = true;
            }

            if (inserted) insertedCount++;
        }

        return insertedCount;
    }

    // 创建直播间评论拉黑按钮
    function createLiveCommentBlockBtn(userInfo) {
        const btn = document.createElement('div');
        btn.className = 'live-block-btn';
        btn.dataset.blocked = 'false';
        btn.innerHTML = `
            <svg class="icon" style="width:1em;height:1em;vertical-align:middle;fill:currentColor;overflow:hidden;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z"/></svg>
        `;

        btn.style.cssText = `
            display:inline-flex;align-items:center;justify-content:center;
            width:20px;height:20px;cursor:pointer;color:#8a9199;
            border-radius:4px;transition:all 0.2s;margin-left:6px;
            flex-shrink:0;
        `;

        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            btn.style.pointerEvents = 'none';

            const isCurrentlyBlocked = btn.dataset.blocked === 'true';
            let secUid = userInfo.secUid;

            if (!secUid && userInfo.nickname) {
                secUid = liveCommentUserMap.get(userInfo.nickname)?.secUid || null;
            }

            if (!secUid && userInfo.nickname) {
                showToast('正在获取用户信息...');
                secUid = await getLiveCommentSecUid(userInfo.nickname);
            }

            if (!secUid) {
                showToast('无法获取用户信息，请先点击用户名弹出资料卡');
                btn.style.pointerEvents = 'auto';
                return;
            }

            const result = await blockUser(secUid, isCurrentlyBlocked);

            if (result.success) {
                if (result.isBlocked) {
                    btn.dataset.blocked = 'true';
                    btn.style.color = '#fe2c55';
                    showToast('已拉黑 ' + userInfo.nickname);
                    // 记录到拉黑日志（直播间评论）
                    try {
                        recordBlockedUser(enrichAuthorInfo({
                            secUid: secUid,
                            nickname: userInfo.nickname || ''
                        }), 'live-comment');
                    } catch (e) {}
                } else {
                    btn.dataset.blocked = 'false';
                    btn.style.color = '#8a9199';
                    showToast('已解除拉黑 ' + userInfo.nickname);
                }
            }

            setTimeout(() => { btn.style.pointerEvents = 'auto'; }, 1000);
        });

        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openBlockSettings();
        });

        return btn;
    }

    // 直播间聊天消息DOM变化监听
    function setupLiveStreamChatObserver() {
        if (!isLiveStreamPage()) return;

        const liveChatObserver = new MutationObserver((mutations) => {
            let hasNewChat = false;
            for (const m of mutations) {
                if (m.type === 'childList' && m.addedNodes.length > 0) {
                    hasNewChat = true;
                    break;
                }
            }
            if (hasNewChat) {
                insertButtonsForLiveStreamComments();
            }
        });

        // 先找到聊天容器再观察
        setTimeout(() => {
            const items = findLiveChatMessageElements();
            if (items.length > 0 && items[0].parentElement) {
                liveChatObserver.observe(items[0].parentElement, { childList: true });
                console.log('[抖音拉黑] 直播间聊天变化监听已启动');
            } else {
                liveChatObserver.observe(document.body, { childList: true, subtree: true });
                console.log('[抖音拉黑] 直播间聊天监听已启动（全局模式，等待聊天区域出现）');
            }
        }, 1000);
    }

    // 为推荐页直播间播放器插入拉黑按钮
    // 从推荐页直播卡片的info区域提取用户信息（user链接中的 sec_uid）
    function getRecommendLiveStreamInfo(container) {
        if (!container) return null;

        // 1. 优先在卡片info区域（昵称附近）查找用户链接
        //    这样可以避免误取到"下一个视频"或"相关推荐"中的用户链接
        const infoArea = container.querySelector('.mW1rnCF4, .USi52T4u, [class*="info"]');

        // 在info区域查找用户链接（用更宽松的匹配方式）
        const allUserLinks = container.querySelectorAll('a[href*="/user/"]');

        // 过滤掉"视频"链接（这些是普通视频而非直播主）
        // 普通视频的链接通常带有 enter_method=video_title 或 vid= 参数
        const liveLinks = Array.from(allUserLinks).filter(a => {
            const href = a.getAttribute('href') || '';
            // 排除明显是视频卡片的链接
            if (/enter_method=video_title/.test(href)) return false;
            if (/[?&]vid=/.test(href)) return false;
            if (/[?&]from_gid=/.test(href)) return false;
            // 排除live.douyin.com链接
            if (href.includes('live.douyin.com')) return false;
            return true;
        });

        // 优先使用 infoArea 内的用户链接
        let userLink = null;
        if (infoArea) {
            userLink = infoArea.querySelector('a[href*="/user/"]');
        }

        // 如果infoArea里没有，退而求其次，从过滤后的liveLinks中取一个
        if (!userLink && liveLinks.length > 0) {
            userLink = liveLinks[0];
        }

        // 最后再退回原始查询（兼容旧版结构）
        if (!userLink) {
            userLink = container.querySelector('a[href*="/user/MS4wLj"]');
        }

        if (!userLink) {
            // 调试：列出所有a链接的href，便于排查
            const allHrefs = Array.from(container.querySelectorAll('a[href]'))
                .map(a => a.getAttribute('href'))
                .filter(h => h && h.length < 200)
                .slice(0, 10);
            console.log('[抖音一键拉黑] 推荐页直播卡片未找到用户链接，候选href:', allHrefs);
            return null;
        }

        const href = userLink.getAttribute('href') || '';

        // 尝试匹配多种 sec_uid 格式
        let secUidMatch = href.match(/MS4wLj[A-Za-z0-9_\-]{15,}/);
        if (!secUidMatch) {
            // 兜底：直接提取 /user/ 后面的 id
            secUidMatch = href.match(/\/user\/([^?&/]+)/);
        }

        if (!secUidMatch) {
            console.log('[抖音一键拉黑] 推荐页直播卡片用户链接中无 sec_uid:', href);
            return null;
        }

        // 提取昵称：取昵称span或链接文本
        const nickEl = (infoArea && infoArea.querySelector('[class*="nickname"], [class*="c9YbeHv6"]')) || userLink;
        const nickname = (nickEl.textContent || '').replace(/^@/, '').trim();

        const result = {
            secUid: secUidMatch[0],
            nickname: nickname || '主播'
        };
        console.log('[抖音一键拉黑] 推荐页卡片直播主播已提取:', result);
        return result;
    }

    function insertButtonForRecommendLiveStream() {
        // 检查直播间功能是否开启
        if (!enableLiveBlock) return 0;

        // 只在首页推荐页执行
        if (isVideoDetailPage() || isLiveStreamPage()) {
            return 0;
        }

        let totalInserted = 0;

        // 途径1：播放器模式的直播（带 douyin-player-controls）
        const playerControls = document.querySelector('.douyin-player-controls');
        if (playerControls && !document.querySelector('.douyin-recommend-live-block-btn')) {
            const hostInfo = getLiveStreamHostInfo();
            if (hostInfo && hostInfo.secUid) {
                console.log('[抖音一键拉黑] 推荐页播放器直播主播:', hostInfo);
                const btn = createRecommendLiveBlockBtn(hostInfo);
                const controlsRight = document.querySelector('.douyin-player-controls-right');
                if (controlsRight) {
                    controlsRight.appendChild(btn);
                    totalInserted++;
                }
            }
        }

        // 途径2：卡片信息区模式的直播（feed-live，user链接中包含sec_uid）
        const feedLiveCards = document.querySelectorAll('[data-e2e="feed-live"]');
        for (const card of feedLiveCards) {
            if (card.querySelector('.douyin-recommend-live-block-btn')) continue;

            const hostInfo = getRecommendLiveStreamInfo(card);
            if (!hostInfo || !hostInfo.secUid) continue;

            console.log('[抖音一键拉黑] 推荐页卡片直播主播:', hostInfo);

            const btn = createRecommendLiveBlockBtn(hostInfo);

            // 插入到卡片信息区域（昵称旁边）
            const infoArea = card.querySelector('.mW1rnCF4, .USi52T4u, [class*="info"]');
            const nickArea = card.querySelector('.c9YbeHv6, [class*="nickname"]');
            if (infoArea && nickArea && nickArea.parentElement) {
                nickArea.parentElement.insertBefore(btn, nickArea.nextSibling);
            } else if (infoArea) {
                infoArea.appendChild(btn);
            } else {
                card.appendChild(btn);
            }
            totalInserted++;
        }

        if (totalInserted > 0) {
            console.log('[抖音一键拉黑] 推荐页直播间拉黑按钮已插入', totalInserted, '个');
        }
        return totalInserted;
    }

    function createRecommendLiveBlockBtn(hostInfo) {
        const btn = document.createElement('div');
        btn.className = 'douyin-recommend-live-block-btn';
        btn.dataset.blocked = 'false';
        btn.innerHTML = `
            <svg class="icon" style="width:1em;height:1em;vertical-align:middle;fill:currentColor;overflow:hidden;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z"/></svg>
        `;

        btn.style.cssText = `
            display:inline-flex;align-items:center;justify-content:center;
            width:28px;height:28px;cursor:pointer;color:#fff;
            border-radius:4px;transition:all 0.2s;
            background:rgba(0,0,0,0.3);flex-shrink:0;margin-left:6px;
        `;

        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            btn.style.pointerEvents = 'none';
            const isCurrentlyBlocked = btn.dataset.blocked === 'true';
            const result = await blockUser(hostInfo.secUid, isCurrentlyBlocked);
            if (result.success) {
                if (result.isBlocked) {
                    btn.dataset.blocked = 'true';
                    btn.style.background = 'rgba(254,44,85,0.6)';
                    showToast('已拉黑 ' + (hostInfo.nickname || '主播'));
                    // 记录到拉黑日志（推荐页直播间卡片）
                    try {
                        recordBlockedUser(enrichAuthorInfo({
                            secUid: hostInfo.secUid,
                            nickname: hostInfo.nickname || ''
                        }), 'live-recommend');
                    } catch (e) {}
                } else {
                    btn.dataset.blocked = 'false';
                    btn.style.background = 'rgba(0,0,0,0.3)';
                    showToast('已解除拉黑');
                }
            }
            setTimeout(() => { btn.style.pointerEvents = 'auto'; }, 1000);
        });

        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openBlockSettings();
        });

        return btn;
    }

    // 为直播间主播信息侧边栏插入拉黑按钮
    async function insertButtonForLiveStreamHost() {
        if (!isLiveStreamPage()) {
            return 0;
        }

        // 通用方式查找主播信息容器
        const hostInfo = await getLiveStreamHostFromSidePanel();
        if (!hostInfo || !hostInfo.secUid) {
            return 0;
        }

        console.log('[抖音一键拉黑] 直播间主播信息:', hostInfo);

        // 查找插入位置——跟随按钮
        const followBtn = document.querySelector('[data-e2e="feed-follow-icon"], .follow, [class*="follow"]');
        if (followBtn) {
            if (followBtn.parentElement) {
                if (followBtn.parentElement.querySelector('.live-host-block-btn')) return 0;

                const btn = createLiveHostBlockBtn(hostInfo);
                followBtn.parentElement.insertBefore(btn, followBtn.nextSibling);
                return 1;
            }
        }

        // 兜底：查找包含主播头像的容器
        const avatarImg = document.querySelector('img[src*="douyinpic.com"]');
        if (avatarImg) {
            let container = avatarImg.parentElement;
            for (let i = 0; i < 8 && container; i++) {
                if (container.querySelector('.live-host-block-btn')) return 0;
                const texts = container.querySelectorAll('span, div');
                for (const t of texts) {
                    if (t.textContent && t.textContent.trim().length >= 2 && t.textContent.trim().length <= 30) {
                        if (t.textContent.trim() === hostInfo.nickname) {
                            const btn = createLiveHostBlockBtn(hostInfo);
                            t.parentElement.insertBefore(btn, t.nextSibling);
                            return 1;
                        }
                    }
                }
                container = container.parentElement;
            }
        }

        return 0;
    }

    function createLiveHostBlockBtn(hostInfo) {
        const btn = document.createElement('div');
        btn.className = 'live-host-block-btn';
        btn.dataset.blocked = 'false';
        btn.innerHTML = `
            <svg class="icon" style="width:1em;height:1em;vertical-align:middle;fill:currentColor;overflow:hidden;" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z"/></svg>
        `;
        btn.style.cssText = `
            display:flex;align-items:center;justify-content:center;
            width:36px;height:36px;cursor:pointer;color:#61666d;
            border-radius:8px;transition:all 0.2s;
        `;
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            btn.style.pointerEvents = 'none';
            const isCurrentlyBlocked = btn.dataset.blocked === 'true';
            const result = await blockUser(hostInfo.secUid, isCurrentlyBlocked);
            if (result.success) {
                if (result.isBlocked) {
                    btn.dataset.blocked = 'true';
                    btn.style.color = '#fe2c55';
                    btn.style.background = 'rgba(254, 44, 85, 0.1)';
                    showToast('已拉黑 ' + hostInfo.nickname);
                    // 记录到拉黑日志（直播间主播）
                    try {
                        recordBlockedUser(enrichAuthorInfo({
                            secUid: hostInfo.secUid,
                            nickname: hostInfo.nickname || ''
                        }), 'live-host');
                    } catch (e) {}
                } else {
                    btn.dataset.blocked = 'false';
                    btn.style.color = '#61666d';
                    btn.style.background = 'transparent';
                    showToast('已解除拉黑 ' + hostInfo.nickname);
                }
            }
            setTimeout(() => { btn.style.pointerEvents = 'auto'; }, 1000);
        });
        btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openBlockSettings();
        });
        return btn;
    }

    // 主初始化函数 - 增强版
    function init() {
        console.log('[抖音拉黑] 初始化 v6.0 (关键词拉黑 + 拉黑日志版)');

        // 检查用户是否同意免责协议
        if (!userAgreedDisclaimer && !checkDisclaimerAgreed()) {
            console.log('[抖音一键拉黑] 用户未同意免责声明，暂停初始化');
            return;
        }
        userAgreedDisclaimer = true;

        // 启动WebSocket拦截器（必须最早执行）
        setupWebSocketInterceptor();

        // 首次立即插入
        insertButtonsForAll();
        insertButtonsForComments();

        if (isVideoDetailPage()) {
            insertButtonForVideoDetailPage();
        }

        if (isLiveStreamPage()) {
            insertButtonsForLiveStreamComments();
            insertButtonForLiveStreamHost();
            setupLiveStreamChatObserver();
        }

        // 推荐页直播间
        insertButtonForRecommendLiveStream();

        // 启动关键词拉黑扫描
        processAllCommentsForBlockWord();

        // 启动弹幕按钮扫描
        processAllDanmu();
        processDanmakuDataListForBlockWord();

        // 启动听抖音按钮替换为不感兴趣按钮（安装创建管线 Hook + 转换存量，无需循环扫描）
        if (replaceListenWithDislike) {
            replaceListenButtonsWithDislike();
        }

        // 定时扫描弹幕（弹幕是动态滚动的，需要频繁检查）
        setInterval(() => {
            processAllDanmu();
            processDanmakuDataListForBlockWord();
        }, 500);

        // 页面可见性变化时的处理
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                console.log('[抖音一键拉黑] 页面变为可见，重新检查评论区');
                insertButtonsForComments();
                processAllCommentsForBlockWord();
                processAllDanmu();
                if (isLiveStreamPage()) {
                    insertButtonsForLiveStreamComments();
                    insertButtonForLiveStreamHost();
                    setupLiveStreamChatObserver();
                }
            }
        });
    }

    // 监听新视频加载 - 增强版
    function observeNewVideos() {
        console.log('[抖音一键拉黑] 开始监听新视频和评论区变化');

        let debounceTimer = null;
        let commentDebounceTimer = null;
        let lastProcessedComments = new Set(); // 用于去重

        const observer = new MutationObserver((mutations) => {
            let hasNewVideo = false;
            let hasNewComment = false;
            let newCommentItems = []; // 收集新的评论项

            for (const mutation of mutations) {
                if (mutation.type === 'childList') {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            // 检测视频区域 - 基于 data-e2e 和结构关系（避免使用 class）
                            // 方式1：检测到包含视频头像链接的新节点
                            if (node.querySelector && node.querySelector('a[data-e2e="video-avatar"]')) {
                                hasNewVideo = true;
                            }
                            // 方式2：检测到包含用户链接的新节点
                            else if (node.querySelector && node.querySelector('a[href*="/user/"]')) {
                                // 进一步验证是否包含点赞图标，确认是互动区域
                                if (node.querySelector('[data-e2e="video-player-digg"]')) {
                                    hasNewVideo = true;
                                }
                            }
                            // 方式3：检测到包含关注图标的新节点
                            else if (node.querySelector && node.querySelector('[data-e2e="feed-follow-icon"]')) {
                                // 进一步验证是否包含点赞图标
                                if (node.querySelector('[data-e2e="video-player-digg"]')) {
                                    hasNewVideo = true;
                                }
                            }
                            // 方式4：检测到包含点赞图标的新节点（可能是新的互动面板）
                            else if (node.getAttribute && node.getAttribute('data-e2e') === 'video-player-digg') {
                                hasNewVideo = true;
                            }
                            // 方式5：检测到视频播放器相关节点
                            else if (node.getAttribute && (
                                node.getAttribute('data-e2e') === 'video-player' ||
                                node.getAttribute('data-e2e') === 'slide-content'
                            )) {
                                hasNewVideo = true;
                            }

                            // 检测评论区 - 基于 data-e2e
                            // 方式1：直接检测评论项
                            if (node.getAttribute && node.getAttribute('data-e2e') === 'comment-item') {
                                hasNewComment = true;
                                if (!lastProcessedComments.has(node)) {
                                    newCommentItems.push(node);
                                    lastProcessedComments.add(node);
                                }
                            }
                            // 方式2：检测包含评论项的容器
                            else if (node.querySelector) {
                                const commentItems = node.querySelectorAll('[data-e2e="comment-item"]');
                                if (commentItems.length > 0) {
                                    hasNewComment = true;
                                    commentItems.forEach(item => {
                                        if (!lastProcessedComments.has(item)) {
                                            newCommentItems.push(item);
                                            lastProcessedComments.add(item);
                                        }
                                    });
                                }
                            }
                        }
                    }
                }

                if (hasNewVideo && hasNewComment) break;
            }

            // 处理视频变化
            if (hasNewVideo) {
                if (debounceTimer) {
                    clearTimeout(debounceTimer);
                }

                debounceTimer = setTimeout(() => {
                    console.log('[抖音一键拉黑] 检测到新视频，插入按钮');
                    insertButtonsForAll();
                    insertButtonsForComments();
                    if (isLiveStreamPage()) {
                        insertButtonsForLiveStreamComments();
                        insertButtonForLiveStreamHost();
                        setupLiveStreamChatObserver();
                    }
                }, 150);
            }

            // 处理评论区变化 - 优先处理单个新评论项
            if (hasNewComment) {
                if (commentDebounceTimer) {
                    clearTimeout(commentDebounceTimer);
                }

                commentDebounceTimer = setTimeout(() => {
                    if (newCommentItems.length > 0) {
                        console.log('[抖音一键拉黑] 检测到', newCommentItems.length, '条新评论，单独处理');
                        // 只处理新的评论项
                        for (const item of newCommentItems) {
                            if (isValidCommentElement(item) && !item.querySelector('.douyin-comment-block-btn')) {
                                insertButtonForComment(item);
                            }
                            // 关键词拉黑扫描
                            handleCommentBlockWord(item);
                        }
                    } else {
                        // 如果没有收集到具体的新评论项，执行全面检查
                        console.log('[抖音一键拉黑] 检测到评论区变化，全面检查');
                        insertButtonsForComments();
                        processAllCommentsForBlockWord();
                    }

                    // ===== 弹幕：检测到节点变化就扫一遍 =====
                    processAllDanmu();

                    // ===== 批量模式：新评论出现时立即触发扫描 =====
                    if (batchBlockState.active && Date.now() - batchBlockState.startTime >= 3000) {
                        setTimeout(processBatchBlockQueue, 0);
                    }
                }, 100);
            }

            // 清理已处理集合，防止内存泄漏（保留最近1000个）
            if (lastProcessedComments.size > 1000) {
                const iterator = lastProcessedComments.values();
                for (let i = 0; i < 500; i++) {
                    const value = iterator.next().value;
                    if (value) lastProcessedComments.delete(value);
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        console.log('[抖音一键拉黑] 已启动视频和评论区监听');
    }

    // ========== 批量拉黑模式（长按快捷键 >5秒） ==========
    const batchBlockState = {
        active: false,
        startTime: 0,
        timer: null,
        processedUids: new Set(),
        running: false,
        authorSecUid: null,      // 当前视频作者的 sec_uid
        authorBtn: null,         // 视频作者对应的评论按钮
        authorPending: false,    // 是否还有作者未拉黑
        phaseLabel: '扫描评论区中…',
        stats: { success: 0, failed: 0, authorPending: 0 }
    };

    // 提取当前视频作者 sec_uid（按优先级：全局变量 → 视频详情按钮 → 视频卡片按钮 → 推荐流卡片 → 互动面板拉黑按钮反推）
    function getCurrentVideoAuthorSecUid() {
        const win = unsafeWindow || window;
        const candidates = [
            () => {
                // 新方案：优先从页面内存数据（React Fiber awemeInfo）获取当前视频作者。
                // 详情页取 [data-e2e="detail-video-info"]；推荐流取视口内可见的卡片锚点。
                // 通过 data-e2e-aweme-id 交叉校验，避免取到其它视频/卡片的数据
                try {
                    const anchors = document.querySelectorAll('[data-e2e="detail-video-info"], [data-e2e="video-detail"], [data-e2e="feed-item"], [data-e2e="video-info"]');
                    // 先找视口内可见的锚点
                    for (const el of anchors) {
                        const rect = el.getBoundingClientRect();
                        if (rect.bottom < -50 || rect.top > window.innerHeight + 50) continue;
                        const info = getAuthorInfoFromFiber(el);
                        if (info && info.secUid) {
                            console.log('[抖音一键拉黑] getCurrentVideoAuthorSecUid 通过Fiber awemeInfo获取到:', info);
                            return info.secUid;
                        }
                    }
                    // 兜底：取第一个带 aweme-id 的锚点（详情页通常只有1条）
                    if (anchors.length > 0) {
                        const info = getAuthorInfoFromFiber(anchors[0]);
                        if (info && info.secUid) return info.secUid;
                    }
                } catch (e) {}
                return null;
            },
            () => win.__INITIAL_STATE__?.user?.sec_uid,
            () => win.__INITIAL_STATE__?.aweme?.author?.sec_uid,
            () => win.__INITIAL_STATE__?.awemeItem?.author?.sec_uid,
            () => win.__INITIAL_STATE__?.video?.author?.sec_uid,
            () => win.__INITIAL_STATE__?.videoInfo?.author?.sec_uid,
            () => win.__INITIAL_STATE__?.currentVideo?.author?.sec_uid,
            () => win.__SSR_DATA__?.user?.sec_uid,
            () => win.__SSR_DATA__?.aweme?.author?.sec_uid,
            () => win.__INITIAL_PROPS__?.aweme?.author?.sec_uid,
            () => win._ROUTER_DATA?.loaderData?.aweme?.aweme?.author?.sec_uid,
            () => {
                // 兜底：尝试从页面上的"作者主页"链接获取
                const authorLink = document.querySelector('a[data-e2e="video-info-username"], [data-e2e="user-info"] a[href*="/user/"], .user-info a[href*="/user/"]');
                if (authorLink) {
                    const href = authorLink.getAttribute('href') || '';
                    const m = href.match(/MS4wLj[A-Za-z0-9_\-]+/);
                    return m ? m[0] : null;
                }
                return null;
            },
            () => {
                // 兜底 2：从 videoPlayer / 视频容器中已插入的拉黑按钮反推
                const btn = document.querySelector('.douyin-block-btn[data-sec-uid]');
                if (btn) {
                    const sec = btn.dataset.secUid;
                    if (sec && sec.startsWith('MS4wLj')) return sec;
                }
                return null;
            },
            () => {
                // 兜底 3（推荐流 feed 卡片）：从可见的 [data-e2e="feed-item"] 容器中
                // 提取作者主页链接 href 里的 MS4wLj... 段。
                // 抖音推荐流中作者头像/昵称是 <a href="//www.douyin.com/user/MS4wLj...">，class 名常变。
                const items = document.querySelectorAll('[data-e2e="feed-item"]');
                for (const item of items) {
                    // 优先匹配当前视口中可见的那个 feed-item
                    const rect = item.getBoundingClientRect();
                    if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
                    const link = item.querySelector('a[href*="/user/MS4wLj"]');
                    if (link) {
                        const href = link.getAttribute('href') || '';
                        const m = href.match(/MS4wLj[A-Za-z0-9_\-]+/);
                        if (m) {
                            console.log('[抖音一键拉黑] 推荐流兜底提取到作者 sec_uid:', m[0]);
                            return m[0];
                        }
                    }
                }
                return null;
            },
            () => {
                // 兜底 4（推荐流兜底）：不限定 feed-item，直接全文档搜
                // 第一个匹配到的 /user/MS4wLj 链接（一般就是当前可见视频的作者）
                const link = document.querySelector('a[href*="/user/MS4wLj"]');
                if (link) {
                    const href = link.getAttribute('href') || '';
                    const m = href.match(/MS4wLj[A-Za-z0-9_\-]+/);
                    if (m) {
                        console.log('[抖音一键拉黑] 全文档兜底提取到作者 sec_uid:', m[0]);
                        return m[0];
                    }
                }
                return null;
            }
        ];
        for (const fn of candidates) {
            try {
                const v = fn();
                if (v && typeof v === 'string' && v.startsWith('MS4wLj')) {
                    return v;
                }
            } catch (e) {}
        }
        console.warn('[抖音一键拉黑] getCurrentVideoAuthorSecUid 所有兜底都失败，未识别到视频作者');
        return null;
    }

    function showBatchBlockIndicator() {
        let indicator = document.getElementById('douyin-batch-block-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'douyin-batch-block-indicator';
            indicator.innerHTML = `
                <div class="batch-header">
                    <span class="batch-pulse-dot"></span>
                    <span>批量拉黑进行中</span>
                </div>
                <div class="batch-phase" id="batch-phase">扫描评论区中…</div>
                <div class="batch-stats">
                    <span>成功 <span class="batch-count" id="batch-success">0</span></span>
                    <span>失败 <span class="batch-count" id="batch-failed">0</span></span>
                    <span>作者待拉黑 <span class="batch-count" id="batch-author-pending">0</span></span>
                </div>
            `;
            document.body.appendChild(indicator);
        }
        const s = document.getElementById('batch-success');
        const f = document.getElementById('batch-failed');
        const p = document.getElementById('batch-author-pending');
        if (s) s.textContent = batchBlockState.stats.success;
        if (f) f.textContent = batchBlockState.stats.failed;
        if (p) p.textContent = batchBlockState.stats.authorPending;
        indicator.style.display = 'block';
    }

    function hideBatchBlockIndicator() {
        const indicator = document.getElementById('douyin-batch-block-indicator');
        if (indicator) indicator.style.display = 'none';
    }

    function updateBatchIndicator() {
        const indicator = document.getElementById('douyin-batch-block-indicator');
        if (indicator && indicator.style.display === 'block') {
            const s = document.getElementById('batch-success');
            const f = document.getElementById('batch-failed');
            const p = document.getElementById('batch-author-pending');
            const ph = document.getElementById('batch-phase');
            if (s) s.textContent = batchBlockState.stats.success;
            if (f) f.textContent = batchBlockState.stats.failed;
            if (p) p.textContent = batchBlockState.stats.authorPending;
            if (ph && batchBlockState.phaseLabel) ph.textContent = batchBlockState.phaseLabel;
        }
    }

    function startBatchBlock() {
        if (batchBlockState.active) return;
        batchBlockState.active = true;
        batchBlockState.startTime = Date.now();
        batchBlockState.stats = { success: 0, failed: 0, authorPending: 0 };
        batchBlockState.authorSecUid = null;
        batchBlockState.authorBtn = null;
        batchBlockState.authorPending = false;
        batchBlockState.phaseLabel = '扫描评论区中…';
        console.log('[抖音一键拉黑] 长按检测启动, batchLongPressMs=', batchLongPressMs, ' batchConcurrency=', batchConcurrency, ' blockVideoAuthorAfterBatch=', blockVideoAuthorAfterBatch);

        // 提前预取视频作者 sec_uid（多路兜底）
        try {
            batchBlockState.authorSecUid = getCurrentVideoAuthorSecUid();
            console.log('[抖音一键拉黑] 当前视频作者 sec_uid:', batchBlockState.authorSecUid);
        } catch (e) {
            console.warn('[抖音一键拉黑] 预取作者 sec_uid 异常:', e);
        }

        // 定时器：长按达到 batchLongPressMs 之后才进入批量模式
        if (batchBlockState.timer) {
            clearTimeout(batchBlockState.timer);
            batchBlockState.timer = null;
        }
        batchBlockState.timer = setTimeout(() => {
            if (batchBlockState.active) {
                enterBatchBlockMode();
            }
        }, batchLongPressMs);
    }

    function enterBatchBlockMode() {
        showToast('批量拉黑模式已启动，并发拉黑中');
        showBatchBlockIndicator();
        processBatchBlockQueue();
    }

    // 用户停止长按：先停止扫描，最后拉黑作者
    async function stopBatchBlock() {
        const duration = Date.now() - batchBlockState.startTime;
        const wasActive = batchBlockState.active;

        batchBlockState.active = false;
        if (batchBlockState.timer) {
            clearTimeout(batchBlockState.timer);
            batchBlockState.timer = null;
        }

        if (!wasActive) return;

        if (duration < batchLongPressMs) {
            // 短按：执行原有单条拉黑逻辑
            triggerBlockFromShortcut();
        } else {
            // 长按结束：等待当前并发队列结束，最后拉黑作者
            batchBlockState.phaseLabel = '收尾中…';
            updateBatchIndicator();

            // 等待 processBatchBlockQueue 自行退出
            await waitForBatchIdle();

            // 最后拉黑作者：每次重取一次 sec_uid（长按期间可能未及时识别）
            // 检查开关：只有开启开关时才拉黑视频作者
            if (!blockVideoAuthorAfterBatch) {
                console.log('[抖音一键拉黑] 批量结束, 开关关闭, 跳过拉黑视频作者');
                setTimeout(() => {
                    hideBatchBlockIndicator();
                    const { success, failed } = batchBlockState.stats;
                    showToast(`批量拉黑结束：成功 ${success}，失败 ${failed}`);
                }, 600);

                // 60秒后清空已处理集合，避免内存泄漏
                setTimeout(() => {
                    batchBlockState.processedUids.clear();
                    batchBlockState.stats = { success: 0, failed: 0, authorPending: 0 };
                }, 60000);
                return;
            }

            // 获取视频作者 sec_uid - 使用与刷视频时相同的函数
            let authorSecUid = batchBlockState.authorSecUid;
            
            // 方式1：使用预存的作者信息
            if (!authorSecUid) {
                console.log('[抖音一键拉黑] 预存作者信息为空，尝试重新获取...');
                try {
                    authorSecUid = getCurrentVideoAuthorSecUid();
                } catch (e) {
                    console.warn('[抖音一键拉黑] getCurrentVideoAuthorSecUid 失败:', e);
                }
            }
            
            // 方式2：使用视频详情页获取函数（与刷视频时相同）
            if (!authorSecUid) {
                try {
                    const authorInfo = getAuthorInfoFromVideoDetailPage();
                    if (authorInfo && authorInfo.secUid) {
                        authorSecUid = authorInfo.secUid;
                        console.log('[抖音一键拉黑] 从视频详情页获取到作者:', authorSecUid);
                    }
                } catch (e) {
                    console.warn('[抖音一键拉黑] getAuthorInfoFromVideoDetailPage 失败:', e);
                }
            }
            
            // 方式3：从当前播放的视频卡片获取（针对推荐流）
            if (!authorSecUid) {
                try {
                    // 查找当前可见的视频卡片
                    const videoCards = document.querySelectorAll('[data-e2e="feed-item"], .swiper-slide-active, [class*="video-card"], [class*="feed-card"]');
                    for (const card of videoCards) {
                        const rect = card.getBoundingClientRect();
                        // 检查是否在视口中央区域
                        if (rect.top < window.innerHeight / 2 && rect.bottom > window.innerHeight / 2) {
                            // 在卡片中查找作者链接
                            const authorLinks = card.querySelectorAll('a[href*="/user/MS4wLj"]');
                            for (const link of authorLinks) {
                                const href = link.getAttribute('href') || '';
                                const m = href.match(/MS4wLj[A-Za-z0-9_\-]+/);
                                if (m) {
                                    authorSecUid = m[0];
                                    console.log('[抖音一键拉黑] 从当前视频卡片获取到作者:', authorSecUid);
                                    break;
                                }
                            }
                            if (authorSecUid) break;
                        }
                    }
                } catch (e) {
                    console.warn('[抖音一键拉黑] 从视频卡片获取作者失败:', e);
                }
            }
            
            // 方式4：从页面上的视频详情区域获取
            if (!authorSecUid) {
                try {
                    // 尝试从视频详情页的作者区域获取
                    const detailSelectors = [
                        '[data-e2e="video-info-username"]',
                        '.video-info-container a[href*="/user/"]',
                        '.author-info a[href*="/user/"]',
                        '[class*="author"] a[href*="/user/MS4wLj"]',
                        'a[href*="/user/MS4wLj"]'
                    ];
                    
                    for (const selector of detailSelectors) {
                        const link = document.querySelector(selector);
                        if (link) {
                            const href = link.getAttribute('href') || '';
                            const m = href.match(/MS4wLj[A-Za-z0-9_\-]+/);
                            if (m) {
                                authorSecUid = m[0];
                                console.log('[抖音一键拉黑] 从视频详情区域获取到作者:', authorSecUid, '选择器:', selector);
                                break;
                            }
                        }
                    }
                } catch (e) {
                    console.warn('[抖音一键拉黑] 从视频详情区域获取作者失败:', e);
                }
            }
            
            // 方式5：从已插入的拉黑按钮获取（可能是视频作者的按钮）
            if (!authorSecUid) {
                try {
                    // 查找所有拉黑按钮，尝试找到视频作者的按钮
                    const allBlockBtns = document.querySelectorAll('.douyin-block-btn[data-sec-uid], .douyin-video-detail-block-btn[data-sec-uid]');
                    for (const btn of allBlockBtns) {
                        const sec = btn.dataset.secUid;
                        if (sec && sec.startsWith('MS4wLj')) {
                            // 检查这个按钮是否在视频作者区域
                            const parent = btn.closest('[data-e2e="video-info"], .video-info-container, .author-info, [class*="author"]');
                            if (parent) {
                                authorSecUid = sec;
                                console.log('[抖音一键拉黑] 从视频作者区域的拉黑按钮获取到作者:', authorSecUid);
                                break;
                            }
                        }
                    }
                } catch (e) {
                    console.warn('[抖音一键拉黑] 从拉黑按钮获取作者失败:', e);
                }
            }

            // 方式6：从页面全局变量获取（SSR数据）
            if (!authorSecUid) {
                try {
                    const win = unsafeWindow || window;
                    // 尝试从 __SSR_DATA__ 获取
                    if (win.__SSR_DATA__ && win.__SSR_DATA__.user && win.__SSR_DATA__.user.sec_uid) {
                        authorSecUid = win.__SSR_DATA__.user.sec_uid;
                        console.log('[抖音一键拉黑] 从 __SSR_DATA__.user 获取到作者:', authorSecUid);
                    }
                    // 尝试从 __INITIAL_STATE__ 获取
                    else if (win.__INITIAL_STATE__ && win.__INITIAL_STATE__.user && win.__INITIAL_STATE__.user.sec_uid) {
                        authorSecUid = win.__INITIAL_STATE__.user.sec_uid;
                        console.log('[抖音一键拉黑] 从 __INITIAL_STATE__.user 获取到作者:', authorSecUid);
                    }
                    // 尝试从 render data 获取
                    else if (win._SSR_HYDRATED_DATA && win._SSR_HYDRATED_DATA.user && win._SSR_HYDRATED_DATA.user.sec_uid) {
                        authorSecUid = win._SSR_HYDRATED_DATA.user.sec_uid;
                        console.log('[抖音一键拉黑] 从 _SSR_HYDRATED_DATA.user 获取到作者:', authorSecUid);
                    }
                } catch (e) {
                    console.warn('[抖音一键拉黑] 从页面全局变量获取作者失败:', e);
                }
            }

            // 方式7：兜底 - 如果当前是视频详情页，尝试触发视频详情页的拉黑按钮点击
            if (!authorSecUid && isVideoDetailPage()) {
                console.log('[抖音一键拉黑] 尝试通过视频详情页按钮兜底拉黑作者');
                try {
                    const detailBtn = document.querySelector('.douyin-video-detail-block-btn');
                    if (detailBtn && detailBtn.dataset.blocked !== 'true') {
                        // 模拟点击视频详情页的拉黑按钮
                        detailBtn.click();
                        batchBlockState.stats.success++;
                        batchBlockState.phaseLabel = '已通过详情页按钮拉黑作者';
                        updateBatchIndicator();
                        setTimeout(() => {
                            hideBatchBlockIndicator();
                            const { success, failed } = batchBlockState.stats;
                            showToast(`批量拉黑结束：成功 ${success}，失败 ${failed}`);
                        }, 600);

                        // 60秒后清空已处理集合
                        setTimeout(() => {
                            batchBlockState.processedUids.clear();
                            batchBlockState.stats = { success: 0, failed: 0, authorPending: 0 };
                        }, 60000);
                        return;
                    }
                } catch (e) {
                    console.warn('[抖音一键拉黑] 通过视频详情页按钮兜底失败:', e);
                }
            }

            batchBlockState.authorSecUid = authorSecUid;
            
            console.log('[抖音一键拉黑] 批量结束, blockVideoAuthorAfterBatch=', blockVideoAuthorAfterBatch, ' authorSecUid=', authorSecUid, ' 已处理=', authorSecUid ? batchBlockState.processedUids.has(authorSecUid) : 'n/a');

            if (authorSecUid && !batchBlockState.processedUids.has(authorSecUid)) {
                batchBlockState.phaseLabel = '拉黑视频作者…';
                updateBatchIndicator();
                try {
                    const result = await blockUser(authorSecUid, false, true);
                    if (result && result.success) {
                        batchBlockState.stats.success++;
                        // 同步更新作者评论按钮的状态
                        if (batchBlockState.authorBtn && batchBlockState.authorBtn.isConnected) {
                            markCommentBtnBlocked(batchBlockState.authorBtn);
                        }
                        // 同时更新页面上所有"作者标记"的评论按钮
                        updateAuthorCommentBtns(authorSecUid);
                        // 同步更新视频详情页作者拉黑按钮的状态（与点击"不感兴趣"那条独立按钮）
                        try {
                            const detailBtn = document.querySelector('.douyin-video-detail-block-btn');
                            if (detailBtn && detailBtn.dataset.blocked !== 'true') {
                                detailBtn.dataset.blocked = 'true';
                                detailBtn.style.color = '#fe2c55';
                                detailBtn.title = '已拉黑';
                            }
                        } catch (e) {}
                        // 记录作者拉黑
                        try {
                            const nick = batchBlockState.authorBtn ? extractNicknameFromBtn(batchBlockState.authorBtn) : '';
                            const avatar = batchBlockState.authorBtn ? extractAvatarFromBtn(batchBlockState.authorBtn) : '';
                            recordBlockedUser(enrichAuthorInfo({
                                secUid: authorSecUid,
                                nickname: nick,
                                avatar: avatar
                            }), 'batch-author');
                        } catch (e) {}
                    } else {
                        batchBlockState.stats.failed++;
                    }
                } catch (e) {
                    batchBlockState.stats.failed++;
                }
                updateBatchIndicator();
            } else if (!authorSecUid) {
                batchBlockState.phaseLabel = '未识别到视频作者';
                updateBatchIndicator();
                console.warn('[抖音一键拉黑] 未能识别到视频作者，跳过作者拉黑');
            }

            setTimeout(() => {
                hideBatchBlockIndicator();
                const { success, failed } = batchBlockState.stats;
                showToast(`批量拉黑结束：成功 ${success}，失败 ${failed}`);
            }, 600);
        }

        // 60秒后清空已处理集合，避免内存泄漏
        setTimeout(() => {
            batchBlockState.processedUids.clear();
            batchBlockState.stats = { success: 0, failed: 0, authorPending: 0 };
        }, 60000);
    }

    // 等待批处理空闲（队列执行完）
    function waitForBatchIdle(maxWait = 3000) {
        return new Promise((resolve) => {
            const t0 = Date.now();
            const tick = () => {
                if (!batchBlockState.running || (Date.now() - t0) > maxWait) {
                    resolve();
                    return;
                }
                setTimeout(tick, 100);
            };
            tick();
        });
    }

    // 标记评论按钮为"已拉黑"状态（含过渡动画）
    function markCommentBtnBlocked(btn) {
        if (!btn || !btn.isConnected) return;
        try {
            btn.dataset.blocked = 'true';
            btn.classList.remove('blocked');
            btn.classList.add('blocked', 'batch-just-blocked');
            btn.title = '已拉黑';
            // 图标颜色：与普通已拉黑态一致
            const svg = btn.querySelector('svg');
            if (svg) {
                const path = svg.querySelector('path');
                if (path) path.setAttribute('fill', '#ff4444');
            }
            setTimeout(() => btn.classList.remove('batch-just-blocked'), 500);
        } catch (e) {}
    }

    // 批量更新页面上所有作者评论按钮(给作者评论添加 data-author-comment 标记)
    function updateAuthorCommentBtns(authorSecUid) {
        if (!authorSecUid) return;
        const btns = document.querySelectorAll('.douyin-comment-block-btn[data-author-comment="true"]');
        btns.forEach(btn => {
            if (btn.dataset.secUid === authorSecUid) {
                markCommentBtnBlocked(btn);
            }
        });
    }

    // 主并发批量拉黑队列 - 10 并发（可配置），作者评论延后
    async function processBatchBlockQueue() {
        if (batchBlockState.running) return;
        batchBlockState.running = true;

        const CONCURRENCY = batchConcurrency;
        const authorSecUid = batchBlockState.authorSecUid;

        while (batchBlockState.active) {
            // 扫描所有未处理的评论按钮
            const allBtns = Array.from(document.querySelectorAll('.douyin-comment-block-btn:not([data-blocked="true"])'));

            // 把作者评论的按钮也识别出来（用于最后拉黑）
            const authorBtns = [];
            const normalBtns = [];
            for (const btn of allBtns) {
                const secUid = btn.dataset.secUid;
                if (!secUid) continue;
                if (batchBlockState.processedUids.has(secUid)) continue;

                // 给按钮打上"作者评论"标记，便于后续状态同步
                if (authorSecUid && secUid === authorSecUid) {
                    btn.dataset.authorComment = 'true';
                    authorBtns.push(btn);
                } else {
                    normalBtns.push(btn);
                }
            }

            // 记录作者评论数量（用于指示器）
            if (authorBtns.length > 0) {
                batchBlockState.authorPending = true;
                batchBlockState.stats.authorPending = authorBtns.length;
                // 记录第一个作者按钮用于停止后拉黑作者
                if (!batchBlockState.authorBtn) {
                    batchBlockState.authorBtn = authorBtns[0];
                }
            } else {
                batchBlockState.stats.authorPending = 0;
            }

            // 优先拉黑非作者评论
            if (normalBtns.length === 0) {
                batchBlockState.phaseLabel = authorBtns.length > 0
                    ? '已识别作者评论，长按结束后再拉黑…'
                    : '等待新评论…';
                updateBatchIndicator();
                await new Promise(r => setTimeout(r, 300));
                continue;
            }

            batchBlockState.phaseLabel = authorBtns.length > 0
                ? `拉黑普通评论中（${authorBtns.length} 条作者评论待最后处理）`
                : '拉黑评论中…';
            updateBatchIndicator();

            // 并发执行
            const queue = normalBtns.slice();
            const workers = [];
            for (let i = 0; i < CONCURRENCY; i++) {
                workers.push((async () => {
                    while (batchBlockState.active && queue.length > 0) {
                        const btn = queue.shift();
                        if (!btn) break;
                        if (!batchBlockState.active) break;
                        if (btn.dataset.blocked === 'true') continue;
                        const secUid = btn.dataset.secUid;
                        if (!secUid) continue;
                        if (batchBlockState.processedUids.has(secUid)) continue;
                        batchBlockState.processedUids.add(secUid);

                        try {
                            const result = await blockUser(secUid, false, true);
                            if (result && result.success) {
                                batchBlockState.stats.success++;
                                if (btn.isConnected) markCommentBtnBlocked(btn);
                                // 记录到拉黑日志
                                try {
                                    const info = enrichAuthorInfo({
                                        secUid: secUid,
                                        nickname: extractNicknameFromBtn(btn),
                                        avatar: extractAvatarFromBtn(btn)
                                    });
                                    recordBlockedUser(info, 'batch');
                                } catch (e) {}
                            } else {
                                batchBlockState.stats.failed++;
                            }
                        } catch (e) {
                            batchBlockState.stats.failed++;
                        }

                        // 减少频率：每 3 个成功/失败刷新一次指示器
                        if ((batchBlockState.stats.success + batchBlockState.stats.failed) % 3 === 0) {
                            updateBatchIndicator();
                        }
                    }
                })());
            }
            await Promise.all(workers);

            // 退出条件：用户已松开
            if (!batchBlockState.active) break;

            // 一轮跑完，短暂休息后继续扫描（支持动态加载的新评论）
            await new Promise(r => setTimeout(r, 200));
        }

        hideBatchBlockIndicator();
        batchBlockState.running = false;
    }

    // 键盘快捷键功能
    const STORAGE_KEY = 'douyin-block-shortcut-key';
    const STORAGE_MODIFIERS_KEY = 'douyin-block-shortcut-modifiers';
    const STORAGE_COMMENT_SHORTCUT_KEY = 'douyin-block-comment-shortcut-enabled';
    const STORAGE_LONG_PRESS_MS = 'douyin-block-longpress-ms';
    const STORAGE_BATCH_CONCURRENCY = 'douyin-block-batch-concurrency';
    const STORAGE_BLOCK_VIDEO_AUTHOR = 'douyin-block-block-video-author';
    const STORAGE_BLOCK_WORDS = 'douyin-block-words';
    const STORAGE_BLOCK_WORD_ENABLED = 'douyin-block-word-enabled';
    const STORAGE_HIDE_ON_BLOCK_WORD = 'douyin-block-hide-on-blockword';
    const STORAGE_LOG_BLOCKED = 'douyin-block-log-enabled';
    const STORAGE_LOG_DATA = 'douyin-block-log-data';
    // 场景开关配置
    const STORAGE_ENABLE_DANMU_BLOCK = 'douyin-block-enable-danmu';
    const STORAGE_ENABLE_LIVE_BLOCK = 'douyin-block-enable-live';
    const STORAGE_ENABLE_COMMENT_BLOCK = 'douyin-block-enable-comment';
    const STORAGE_ENABLE_RECOMMEND_BLOCK = 'douyin-block-enable-recommend';
    const STORAGE_ENABLE_VIDEO_DETAIL_BLOCK = 'douyin-block-enable-video-detail';
    const STORAGE_ENABLE_DANMU_RIGHT_CLICK = 'douyin-block-enable-danmu-right-click';
    const STORAGE_AUTO_DISLIKE_ON_BLOCK = 'douyin-block-auto-dislike-on-block'; // 拉黑后自动触发不感兴趣
    const STORAGE_REPLACE_LISTEN_WITH_DISLIKE = 'douyin-block-replace-listen-with-dislike'; // 替换听抖音按钮为不感兴趣按钮
    let blockShortcutKey = localStorage.getItem(STORAGE_KEY) || 'Q';
    let blockShortcutModifiers = JSON.parse(localStorage.getItem(STORAGE_MODIFIERS_KEY) || '{}');
    let commentShortcutEnabled = localStorage.getItem(STORAGE_COMMENT_SHORTCUT_KEY) !== 'false'; // 默认开启
    let batchLongPressMs = parseInt(localStorage.getItem(STORAGE_LONG_PRESS_MS) || '3000', 10);
    let autoDislikeOnBlock = localStorage.getItem(STORAGE_AUTO_DISLIKE_ON_BLOCK) === 'true'; // 拉黑后自动触发不感兴趣
    if (!Number.isFinite(batchLongPressMs) || batchLongPressMs < 500) batchLongPressMs = 5000;
    let batchConcurrency = parseInt(localStorage.getItem(STORAGE_BATCH_CONCURRENCY) || '10', 10);
    if (!Number.isFinite(batchConcurrency) || batchConcurrency < 1) batchConcurrency = 10;
    if (batchConcurrency > 50) batchConcurrency = 50;
    let blockVideoAuthorAfterBatch = localStorage.getItem(STORAGE_BLOCK_VIDEO_AUTHOR) !== 'false'; // 默认开启
    // 关键词拉黑相关
    let blockWords = [];
    try {
        const raw = localStorage.getItem(STORAGE_BLOCK_WORDS) || '';
        blockWords = raw.split('\n').map(s => s.trim()).filter(Boolean);
    } catch (e) { blockWords = []; }
    let blockWordEnabled = localStorage.getItem(STORAGE_BLOCK_WORD_ENABLED) === 'true';
    let hideCommentsOnBlockWord = localStorage.getItem(STORAGE_HIDE_ON_BLOCK_WORD) !== 'false'; // 默认隐藏
    // 拉黑日志相关
    let logBlockedEnabled = localStorage.getItem(STORAGE_LOG_BLOCKED) === 'true';
    // 场景开关变量（默认：评论区、推荐视频、右键跳转开启；弹幕、直播间、视频详情关闭）
    let enableDanmuBlock = localStorage.getItem(STORAGE_ENABLE_DANMU_BLOCK) === 'true';
    let enableLiveBlock = localStorage.getItem(STORAGE_ENABLE_LIVE_BLOCK) === 'true';
    let enableCommentBlock = localStorage.getItem(STORAGE_ENABLE_COMMENT_BLOCK) !== 'false';
    let enableRecommendBlock = localStorage.getItem(STORAGE_ENABLE_RECOMMEND_BLOCK) !== 'false';
    let enableVideoDetailBlock = localStorage.getItem(STORAGE_ENABLE_VIDEO_DETAIL_BLOCK) === 'true';
    let enableDanmuRightClick = localStorage.getItem(STORAGE_ENABLE_DANMU_RIGHT_CLICK) !== 'false';
    let replaceListenWithDislike = localStorage.getItem(STORAGE_REPLACE_LISTEN_WITH_DISLIKE) === 'true'; // 替换听抖音按钮为不感兴趣按钮
    let blockLog = [];
    try {
        const raw = localStorage.getItem(STORAGE_LOG_DATA) || '[]';
        blockLog = JSON.parse(raw);
        if (!Array.isArray(blockLog)) blockLog = [];
    } catch (e) { blockLog = []; }
    if (blockLog.length > 5000) blockLog = blockLog.slice(0, 5000); // 上限保护

    function saveBlockWords() {
        try {
            localStorage.setItem(STORAGE_BLOCK_WORDS, blockWords.join('\n'));
        } catch (e) {}
    }
    function saveBlockLog() {
        try {
            localStorage.setItem(STORAGE_LOG_DATA, JSON.stringify(blockLog));
        } catch (e) {}
    }
    // 记录一条拉黑日志（去重 secUid + 时间聚合）
    function recordBlockedUser(info, source) {
        if (!logBlockedEnabled) return;
        if (!info || !info.secUid) return;
        // 查找现有记录
        const existing = blockLog.find(r => r.secUid === info.secUid);
        if (existing) {
            existing.count = (existing.count || 1) + 1;
            existing.lastTime = Date.now();
            if (source) existing.lastSource = source;
        } else {
            blockLog.unshift({
                secUid: info.secUid,
                userId: info.userId || '',
                nickname: info.nickname || '',
                avatar: info.avatar || '',
                profileUrl: info.profileUrl || ('https://www.douyin.com/user/' + info.secUid),
                firstTime: Date.now(),
                lastTime: Date.now(),
                count: 1,
                lastSource: source || 'manual'
            });
            if (blockLog.length > 5000) blockLog.length = 5000;
        }
        saveBlockLog();
    }
    // 从作者信息推断 profileUrl 与可能的 avatar（不阻塞主流程）
    function enrichAuthorInfo(info) {
        if (!info) return info;
        if (!info.profileUrl && info.secUid) {
            info.profileUrl = 'https://www.douyin.com/user/' + info.secUid;
        }
        return info;
    }

    // 功能键映射表
    const FUNCTION_KEY_MAP = {
        'F1': 'F1', 'F2': 'F2', 'F3': 'F3', 'F4': 'F4', 'F5': 'F5',
        'F6': 'F6', 'F7': 'F7', 'F8': 'F8', 'F9': 'F9', 'F10': 'F10',
        'F11': 'F11', 'F12': 'F12',
        'DELETE': 'Delete', 'DEL': 'Delete',
        'INSERT': 'Insert', 'INS': 'Insert',
        'HOME': 'Home', 'END': 'End',
        'PAGEUP': 'PageUp', 'PAGEDOWN': 'PageDown',
        'ESCAPE': 'Escape', 'ESC': 'Escape',
        'TAB': 'Tab', 'CAPSLOCK': 'CapsLock',
        'BACKSPACE': 'Backspace',
        'ENTER': 'Enter', 'RETURN': 'Enter',
        'SPACE': ' ', 'SPACEKEY': ' ',
        'ARROWUP': 'ArrowUp', 'UP': 'ArrowUp',
        'ARROWDOWN': 'ArrowDown', 'DOWN': 'ArrowDown',
        'ARROWLEFT': 'ArrowLeft', 'LEFT': 'ArrowLeft',
        'ARROWRIGHT': 'ArrowRight', 'RIGHT': 'ArrowRight'
    };

    function isInInputMode() {
        const activeElement = document.activeElement;
        if (!activeElement) return false;
        const tagName = activeElement.tagName.toLowerCase();
        if (tagName === 'input' || tagName === 'textarea') return true;
        if (activeElement.isContentEditable) return true;
        if (activeElement.hasAttribute('contenteditable')) return true;
        return false;
    }

    // HTML 转义
    function escapeHtml(s) {
        if (s == null) return '';
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // 格式化时间戳为可读字符串
    function formatTime(ts) {
        if (!ts) return '-';
        try {
            const d = new Date(ts);
            const pad = n => (n < 10 ? '0' + n : '' + n);
            return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        } catch (e) { return '-'; }
    }

    // 来源翻译
    function sourceLabel(s) {
        switch (s) {
            case 'manual': return '手动';
            case 'manual-unblock': return '解除';
            case 'batch': return '批量';
            case 'batch-author': return '批量-作者';
            case '弹幕': return '弹幕';
            case 'danmu': return '弹幕';
            default:
                if (s && s.startsWith('keyword:')) return '关键词(' + s.slice(8) + ')';
                if (s && s.startsWith('弹幕:')) return '弹幕';
                return s || '-';
        }
    }

    // 拉黑日志页
    function openBlockLogPage() {
        if (document.querySelector('.douyin-block-log-overlay')) {
            return;
        }
        // 拉取最新数据
        try {
            const raw = localStorage.getItem(STORAGE_LOG_DATA) || '[]';
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) blockLog = parsed;
        } catch (e) {}

        const overlay = document.createElement('div');
        overlay.className = 'douyin-block-log-overlay douyin-block-settings-overlay';
        const total = blockLog.length;
        const itemsHtml = blockLog.slice(0, 500).map((r, idx) => {
            const profileUrl = r.profileUrl || ('https://www.douyin.com/user/' + r.secUid);
            const nickname = escapeHtml(r.nickname || '未记录昵称');
            const avatar = r.avatar || '';
            const avatarHtml = avatar
                ? `<img src="${escapeHtml(avatar)}" referrerpolicy="no-referrer" style="width:40px;height:40px;border-radius:50%;object-fit:cover;background:#333;flex-shrink:0;" onerror="this.style.display='none'">`
                : `<div style="width:40px;height:40px;border-radius:50%;background:#333;flex-shrink:0;"></div>`;
            return `
                <div class="douyin-block-log-item" data-sec-uid="${escapeHtml(r.secUid)}" style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:#222;border:1px solid #2a2a2a;border-radius:8px;margin-bottom:8px;">
                    ${avatarHtml}
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:14px;color:#f5f5f5;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${nickname}</div>
                        <div style="font-size:11px;color:#888;margin-top:2px;">${escapeHtml(sourceLabel(r.lastSource))} · ${escapeHtml(formatTime(r.lastTime))} · 累计 ${r.count || 1} 次</div>
                        <a href="${escapeHtml(profileUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#888;text-decoration:none;display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(profileUrl)}</a>
                    </div>
                    <button class="log-unblock-btn" data-sec-uid="${escapeHtml(r.secUid)}" style="background:transparent;border:1px solid #555;color:#bbb;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;flex-shrink:0;">解除拉黑</button>
                </div>
            `;
        }).join('');

        overlay.innerHTML = `
            <div class="douyin-block-log-panel" style="background:#1a1a1a;border-radius:12px;padding:20px;min-width:520px;max-width:680px;max-height:80vh;color:#fff;box-shadow:0 8px 32px rgba(0,0,0,0.5);border:1px solid #333;display:flex;flex-direction:column;">
                <div class="douyin-block-settings-title" style="margin-bottom:12px;">
                    <span>拉黑记录（${total}）</span>
                    <span class="douyin-block-settings-close">×</span>
                </div>
                <div style="display:flex;gap:8px;margin-bottom:10px;">
                    <input id="log-search-input" type="text" placeholder="搜索昵称或sec_uid" style="flex:1;background:#2a2a2a;color:#fff;border:1px solid #333;border-radius:6px;padding:6px 10px;font-size:13px;">
                    <button id="log-clear-all" style="background:#2a2a2a;color:#bbb;border:1px solid #555;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:12px;">清除记录</button>
                </div>
                <div class="douyin-block-log-list" style="overflow-y:auto;flex:1;padding-right:4px;">
                    ${itemsHtml || '<div style="text-align:center;color:#666;padding:40px 0;font-size:13px;">暂无拉黑记录</div>'}
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const closeBtn = overlay.querySelector('.douyin-block-settings-close');
        const searchInput = overlay.querySelector('#log-search-input');
        const clearAllBtn = overlay.querySelector('#log-clear-all');
        const list = overlay.querySelector('.douyin-block-log-list');

        closeBtn.addEventListener('click', () => overlay.remove());
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });

        // 搜索过滤
        searchInput.addEventListener('input', (e) => {
            const q = (e.target.value || '').trim().toLowerCase();
            const allItems = list.querySelectorAll('.douyin-block-log-item');
            allItems.forEach(it => {
                if (!q) {
                    it.style.display = '';
                } else {
                    const sec = (it.dataset.secUid || '').toLowerCase();
                    const text = (it.textContent || '').toLowerCase();
                    it.style.display = (sec.includes(q) || text.includes(q)) ? '' : 'none';
                }
            });
        });

        // 单条解除拉黑（事件委托）
        list.addEventListener('click', async (e) => {
            const btn = e.target.closest('.log-unblock-btn');
            if (!btn) return;
            const sec = btn.dataset.secUid;
            if (!sec) return;
            const originalText = btn.textContent;
            btn.disabled = true;
            btn.textContent = '解除中…';
            try {
                const result = await blockUser(sec, true, true);
                if (result && result.success) {
                    blockLog = blockLog.filter(r => r.secUid !== sec);
                    saveBlockLog();
                    const item = btn.closest('.douyin-block-log-item');
                    if (item) item.remove();
                    const title = overlay.querySelector('.douyin-block-settings-title span');
                    if (title) title.textContent = '拉黑记录（' + blockLog.length + '）';
                    showToast('已解除拉黑');
                } else {
                    showToast('解除失败，请稍后重试');
                    btn.disabled = false;
                    btn.textContent = originalText;
                }
            } catch (err) {
                console.error('[抖音一键拉黑] 解除拉黑异常:', err);
                showToast('解除失败：' + (err && err.message ? err.message : '未知错误'));
                btn.disabled = false;
                btn.textContent = originalText;
            }
        });

        // 清除记录
        clearAllBtn.addEventListener('click', () => {
            if (blockLog.length === 0) {
                showToast('暂无拉黑记录');
                return;
            }
            if (!confirm('确定清除全部 ' + blockLog.length + ' 条拉黑记录？此操作仅清除本地记录，不会解除拉黑。')) return;
            blockLog = [];
            saveBlockLog();
            list.innerHTML = '<div style="text-align:center;color:#666;padding:40px 0;font-size:13px;">暂无拉黑记录</div>';
            const title = overlay.querySelector('.douyin-block-settings-title span');
            if (title) title.textContent = '拉黑记录（0）';
        });
    }

    function normalizeKey(key) {
        if (!key) return '';
        const upperKey = key.toUpperCase();
        return FUNCTION_KEY_MAP[upperKey] || key.toUpperCase();
    }

    function getKeyDisplayName(key, modifiers) {
        if (!key) return '';
        const parts = [];
        if (modifiers?.ctrl) parts.push('Ctrl');
        if (modifiers?.alt) parts.push('Alt');
        if (modifiers?.shift) parts.push('Shift');
        if (modifiers?.meta) parts.push('Meta');

        let keyName = key;
        if (key === ' ') keyName = 'Space';
        parts.push(keyName);

        return parts.join('+');
    }

    function getShortcutDisplayName() {
        return getKeyDisplayName(blockShortcutKey, blockShortcutModifiers);
    }

    // 跟踪鼠标位置
    let mouseX = 0;
    let mouseY = 0;
    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
    });

    function getFocusedBlockButton() {
        const activeElement = document.activeElement;
        if (!activeElement) return null;
        const blockBtn = activeElement.closest('.douyin-block-btn, .douyin-comment-block-btn, .douyin-video-detail-block-btn, .live-block-btn, .live-host-block-btn, .douyin-recommend-live-block-btn');
        return blockBtn;
    }

    // 获取鼠标位置下的拉黑按钮
    function getBlockButtonAtMouse() {
        // 获取鼠标位置的元素
        let element = document.elementFromPoint(mouseX, mouseY);
        if (!element) return null;

        console.log('[抖音一键拉黑] 鼠标位置元素:', element.tagName, element.className?.substring(0, 50));

        // 向上查找拉黑按钮
        let blockBtn = element.closest('.douyin-block-btn, .douyin-comment-block-btn, .douyin-video-detail-block-btn, .live-block-btn, .live-host-block-btn, .douyin-recommend-live-block-btn');

        // 如果没找到，尝试在鼠标周围小范围内查找（处理遮挡情况）
        if (!blockBtn) {
            const offsets = [
                {x: 0, y: 0},
                {x: -5, y: 0}, {x: 5, y: 0},
                {x: 0, y: -5}, {x: 0, y: 5},
                {x: -10, y: 0}, {x: 10, y: 0},
                {x: 0, y: -10}, {x: 0, y: 10}
            ];

            for (const offset of offsets) {
                const testX = mouseX + offset.x;
                const testY = mouseY + offset.y;
                const testElement = document.elementFromPoint(testX, testY);
                if (testElement) {
                    blockBtn = testElement.closest('.douyin-block-btn, .douyin-comment-block-btn, .douyin-video-detail-block-btn, .live-block-btn, .live-host-block-btn, .douyin-recommend-live-block-btn');
                    if (blockBtn) {
                        console.log('[抖音一键拉黑] 在偏移位置找到按钮:', offset);
                        break;
                    }
                }
            }
        }

        if (blockBtn) {
            console.log('[抖音一键拉黑] 找到鼠标下的按钮:', blockBtn.className);
        }

        return blockBtn;
    }

    // 检查鼠标是否在评论区区域
    function isMouseInCommentArea() {
        const element = document.elementFromPoint(mouseX, mouseY);
        if (!element) return false;

        // 检查是否在评论区容器内
        const commentArea = element.closest('[data-e2e="comment-list"], .comment-mainContent, .comment-container, [class*="comment"]');

        if (commentArea) {
            console.log('[抖音一键拉黑] 鼠标在评论区区域内');
        }

        return !!commentArea;
    }

    // ========== 不感兴趣（纯函数触发）==========
    // 整个功能块已注释：自动不感兴趣存在缺陷（视频菜单调出会跳页/按钮消失；评论区 API 行为不一致）
    // 三个函数（triggerVideoDislike / triggerCommentDislike / triggerDislike）保留代码，等待未来抖音 UI 稳定后再启用
    /*
    function triggerVideoDislike() {
        try {
            // 1. 直接在页面上找"不感兴趣"文字的菜单项
            const items = document.querySelectorAll('.fzhg3Mci');
            for (const it of items) {
                const label = (it.textContent || '').trim();
                if (label.includes('不感兴趣')) {
                    it.click();
                    console.log('[抖音一键拉黑] 已点击视频"不感兴趣"');
                    return true;
                }
            }
            // 2. 兜底：通过文本搜索
            const allEls = document.querySelectorAll('div, span, li');
            for (const el of allEls) {
                if (el.children.length > 3) continue;
                const text = (el.textContent || '').trim();
                if (text === '不感兴趣' || text === '不感兴趣（R）') {
                    el.click();
                    console.log('[抖音一键拉黑] 已点击视频"不感兴趣"（文本匹配）');
                    return true;
                }
            }
            // 3. 模拟键盘 R 键（用户提供的 UI 显示 R 键）
            const rEvt = new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', bubbles: true, cancelable: true });
            document.dispatchEvent(rEvt);
            return true;
        } catch (e) {
            console.error('[抖音一键拉黑] 视频不感兴趣触发失败:', e);
            return false;
        }
    }

    function triggerCommentDislike(commentItem) {
        try {
            if (!commentItem) {
                // 兜底：找当前焦点评论或最近评论
                commentItem = document.querySelector('[data-e2e="comment-item"]:hover, [data-e2e="comment-item"].focused, .comment-item:hover');
            }
            if (commentItem) {
                // 1. 直接点 .lA1t997_（不喜欢按钮）
                const dislikeBtn = commentItem.querySelector('.lA1t997_, [data-e2e="comment-dislike"]');
                if (dislikeBtn) {
                    dislikeBtn.click();
                    console.log('[抖音一键拉黑] 已点击评论"不感兴趣"');
                    return true;
                }
                // 2. 兜底：点更多按钮然后选"不感兴趣"
                const moreBtn = commentItem.querySelector('[data-e2e="video-comment-more"], .l_udJNgz');
                if (moreBtn) moreBtn.click();
            }
            return false;
        } catch (e) {
            console.error('[抖音一键拉黑] 评论不感兴趣触发失败:', e);
            return false;
        }
    }

    // 触发不感兴趣（统一入口，自动判断视频/评论）
    function triggerDislike(targetItem) {
        if (targetItem && (targetItem.matches?.('[data-e2e="comment-item"]') || targetItem.closest?.('[data-e2e="comment-item"]'))) {
            return triggerCommentDislike(targetItem.closest('[data-e2e="comment-item"]'));
        }
        return triggerVideoDislike();
    }
    */

    // 不感兴趣菜单项图标（心碎 path，来自抖音原生 video-player-no-like 菜单项）
    // 仅替换原 svg 内部的 path 与 viewBox，保留原 svg 元素的尺寸/类名，与其他按钮天然对齐
    const DISLIKE_ICON_PATH = '<path fill-rule="evenodd" clip-rule="evenodd" d="M22 9.17756C22 9.15578 21.9993 9.13415 21.9979 9.11271C21.9993 9.05948 22 9.0061 22 8.95259C22 5.54223 19.2353 2.77759 15.825 2.77759C14.3806 2.77759 13.0513 3.27431 12 4.10469C10.9487 3.27431 9.61938 2.77759 8.175 2.77759C4.76464 2.77759 2 5.54223 2 8.95259C2 9.0062 2.00069 9.05968 2.00205 9.11301C2.00069 9.13435 2 9.15588 2 9.17756C2 10.4709 2.51833 11.7465 3.22256 12.8983C3.93327 14.0608 4.88418 15.1797 5.86669 16.1802C7.83219 18.1817 10.0219 19.8071 10.96 20.4729C11.5867 20.9176 12.4133 20.9176 13.04 20.4729C13.9781 19.8071 16.1678 18.1817 18.1333 16.1802C19.1158 15.1797 20.0667 14.0608 20.7774 12.8983C21.4817 11.7465 22 10.4709 22 9.17756ZM4 8.95259C4 6.6468 5.86921 4.77759 8.175 4.77759C9.00569 4.77759 9.7792 5.0196 10.4297 5.43793L10.0202 7.98603C10.0073 8.066 10.0273 8.14777 10.0757 8.21274L11.7057 10.403C11.752 10.4652 11.7724 10.543 11.7626 10.6199L11.4741 12.8919C11.4355 13.1962 11.8244 13.3555 12.0103 13.1115L13.895 10.6378C13.96 10.5525 13.9746 10.4391 13.9332 10.3402L13.0428 8.21329C13.0152 8.14735 13.0121 8.07371 13.034 8.00565L13.9249 5.23374C14.4949 4.94189 15.1405 4.77759 15.825 4.77759C18.1308 4.77759 20 6.6468 20 8.95259C20 9.01371 19.9987 9.07446 19.9961 9.13482C19.9943 9.17751 19.9952 9.22003 19.9987 9.26214C19.9765 10.0181 19.6587 10.894 19.0711 11.8551C18.4679 12.8416 17.6288 13.8395 16.7063 14.7789C14.9381 16.5795 12.9537 18.075 12 18.7581C11.0463 18.075 9.06189 16.5795 7.29368 14.7789C6.37124 13.8395 5.53206 12.8416 4.92891 11.8551C4.34127 10.8939 4.0234 10.0179 4.00124 9.2619C4.0048 9.21987 4.00571 9.17743 4.00389 9.13483C4.00131 9.07447 4 9.01371 4 8.95259Z" fill="currentColor"></path>';

    // 模拟真实用户点击（完整 pointer/mouse 事件序列，可触发 React 合成事件）
    // 注意：不传 view 属性——Tampermonkey 沙箱中的 window 是 Proxy，传给 MouseEvent 构造函数会抛 TypeError
    function simulateDomClick(el) {
        if (!el) return false;
        try {
            const rect = el.getBoundingClientRect();
            const base = { bubbles: true, cancelable: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
            ['pointerover', 'pointerenter', 'pointerdown', 'pointerup', 'pointerleave'].forEach(t => {
                try { el.dispatchEvent(new PointerEvent(t, { ...base, pointerId: 1, isPrimary: true, pointerType: 'mouse' })); } catch (e) { }
            });
            ['mouseover', 'mousedown', 'mouseup', 'click'].forEach(t => el.dispatchEvent(new MouseEvent(t, base)));
            return true;
        } catch (e) {
            console.error('[抖音一键拉黑] simulateDomClick 失败:', e);
            try { el.click(); } catch (e2) { }
            return false;
        }
    }

    // 从"更多"按钮的 React fiber 链上定位不感兴趣背后的处理函数 onDislike（不依赖菜单 UI）
    function findDislikeHandler(cardRoot) {
        try {
            const scope = (cardRoot && cardRoot.querySelector) ? cardRoot : document;
            const more = scope.querySelector('[data-e2e="video-play-more"]') || document.querySelector('[data-e2e="feed-active-video"] [data-e2e="video-play-more"]') || document.querySelector('[data-e2e="video-play-more"]');
            if (!more) return null;
            const fiberKey = Object.keys(more).find(k => k.startsWith('__reactFiber$'));
            if (!fiberKey) return null;
            let fiber = more[fiberKey];
            for (let i = 0; i < 16 && fiber; i++) {
                const mp = fiber.memoizedProps;
                if (mp && typeof mp.onDislike === 'function') return mp.onDislike;
                fiber = fiber.return;
            }
        } catch (e) { }
        return null;
    }

    // 无感触发不感兴趣：直接调用 React 组件的 onDislike 处理函数，不打开菜单、不模拟点击
    // 失败时回退到菜单模拟方式（兼容抖音前端结构变更）
    function triggerDislike(cardRoot) {
        const handler = findDislikeHandler(cardRoot);
        if (handler) {
            try {
                handler();
                console.log('[抖音一键拉黑] 已无感触发不感兴趣（直接调用 onDislike 处理函数）');
                return true;
            } catch (e) {
                console.error('[抖音一键拉黑] onDislike 调用失败，回退菜单模拟:', e);
            }
        }
        return triggerDislikeViaMenu(cardRoot);
    }

    // 回退方案：打开"更多"菜单并点击"不感兴趣"菜单项
    function triggerDislikeViaMenu(cardRoot) {
        try {
            let item = document.querySelector('[data-e2e="video-player-no-like"]');
            if (item) {
                simulateDomClick(item);
                console.log('[抖音一键拉黑] 已点击不感兴趣菜单项');
                return true;
            }
            const scope = (cardRoot && cardRoot.querySelector) ? cardRoot : document;
            const more = scope.querySelector('[data-e2e="video-play-more"]') || document.querySelector('[data-e2e="feed-active-video"] [data-e2e="video-play-more"]') || document.querySelector('[data-e2e="video-play-more"]');
            if (!more) {
                console.warn('[抖音一键拉黑] 未找到更多按钮，回退R键');
                const opts = { key: 'r', code: 'KeyR', keyCode: 82, which: 82, bubbles: true, cancelable: true };
                document.dispatchEvent(new KeyboardEvent('keydown', opts));
                window.dispatchEvent(new KeyboardEvent('keydown', opts));
                return false;
            }
            simulateDomClick(more);
            setTimeout(() => {
                item = document.querySelector('[data-e2e="video-player-no-like"]');
                if (item) {
                    simulateDomClick(item);
                    console.log('[抖音一键拉黑] 已触发不感兴趣操作（菜单模拟）');
                } else {
                    console.warn('[抖音一键拉黑] 菜单项未出现，回退R键');
                    const opts = { key: 'r', code: 'KeyR', keyCode: 82, which: 82, bubbles: true, cancelable: true };
                    document.dispatchEvent(new KeyboardEvent('keydown', opts));
                    window.dispatchEvent(new KeyboardEvent('keydown', opts));
                }
            }, 400);
            return true;
        } catch (e) {
            console.error('[抖音一键拉黑] 菜单模拟触发不感兴趣失败:', e);
            return false;
        }
    }

    // 拉黑后触发不感兴趣（直接调用背后处理函数，无 UI 感知）
    function triggerDislikeAfterBlock() {
        try {
            const activeCard = document.querySelector('[data-e2e="feed-active-video"]');
            triggerDislike(activeCard);
            return true;
        } catch (e) {
            console.error('[抖音一键拉黑] 拉黑后触发不感兴趣失败:', e);
            return false;
        }
    }

    // 对按钮容器应用图标替换/点击拦截/tooltip 修正（label 已挂载到容器时调用）
    function applyDislikeToContainer(container) {
        if (!container || container.nodeType !== 1) return;

        // 图标：保留原 svg 元素（尺寸/类名/CSS 全不变，天然与其他按钮对齐），仅替换 viewBox 与内部 path
        const svg = container.querySelector('svg');
        if (svg && svg.getAttribute('data-douyin-block-dislike-icon') !== '1') {
            svg.setAttribute('data-douyin-block-dislike-icon', '1');
            svg.setAttribute('viewBox', '0 0 24 24');
            try { svg.innerHTML = DISLIKE_ICON_PATH; } catch (e) { }
        }

        // 拦截原"听抖音"点击（capture 阶段阻断 React 根容器合成事件），触发不感兴趣
        if (container.getAttribute('data-douyin-block-dislike-bound') !== '1') {
            container.setAttribute('data-douyin-block-dislike-bound', '1');
            container.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                const card = container.closest('[data-e2e="feed-item"]') || container.closest('[data-e2e="feed-active-video"]');
                triggerDislike(card);
                console.log('[抖音一键拉黑] 已触发不感兴趣（替换按钮点击）');
            }, true);
        }

        // 修正悬停 tooltip：抖音的 tooltip 为 hover 时才创建的 portal，动态把"听抖音"改为"不感兴趣"
        const outer = container.closest('[data-popupid]') || container.parentElement;
        if (outer && outer.getAttribute('data-douyin-block-tip-bound') !== '1') {
            outer.setAttribute('data-douyin-block-tip-bound', '1');
            outer.addEventListener('mouseenter', () => {
                const fix = () => {
                    const popupid = outer.getAttribute('data-popupid') || outer.getAttribute('aria-describedby');
                    if (popupid) {
                        const tip = document.getElementById(popupid);
                        if (tip && (tip.textContent || '').trim() === '听抖音') tip.textContent = '不感兴趣';
                    }
                    document.querySelectorAll('[class*="tooltip" i], [role="tooltip"]').forEach(tip => {
                        if ((tip.textContent || '').trim() === '听抖音') tip.textContent = '不感兴趣';
                    });
                };
                setTimeout(fix, 30);
                setTimeout(fix, 150);
            });
        }
    }

    // 将单个"听抖音"文字元素转换为"不感兴趣"（零延迟生效）
    // 若其容器尚未挂载（React 构建子树过程中），标记为 pending，待容器插入时由 Hook 补全图标/监听
    function convertListenLabelToDislike(label) {
        if (!label || label.nodeType !== 1) return;
        const mark = label.getAttribute('data-douyin-block-dislike');
        if (mark === '1' || mark === 'pending') return;
        const t = (label.textContent || '').trim();
        if (t !== '听抖音' && t !== '不感兴趣') return;
        const mounted = !!label.parentElement;
        label.setAttribute('data-douyin-block-dislike', mounted ? '1' : 'pending');
        label.textContent = '不感兴趣';
        label.style.fontSize = '12px';
        if (mounted) applyDislikeToContainer(label.parentElement);
    }

    // 补全子树中 pending 状态的标签（其容器已挂载后调用）
    function finishPendingInSubtree(node) {
        if (!node || node.nodeType !== 1) return;
        if (node.getAttribute('data-douyin-block-dislike') === 'pending') {
            node.setAttribute('data-douyin-block-dislike', '1');
            applyDislikeToContainer(node.parentElement);
        }
        if (!node.querySelectorAll) return;
        const pendings = node.querySelectorAll('[data-douyin-block-dislike="pending"]');
        for (const p of pendings) {
            p.setAttribute('data-douyin-block-dislike', '1');
            applyDislikeToContainer(p.parentElement);
        }
    }

    // 在子树内扫描"听抖音"叶子文字并转换（用于已存在的存量节点）
    function patchListenButtonsInSubtree(root) {
        if (!root) return;
        if (root.nodeType === 1 && root.children && root.children.length === 0 && (root.textContent || '').trim() === '听抖音') {
            convertListenLabelToDislike(root);
        }
        if (!root.querySelectorAll) return;
        const list = root.querySelectorAll('div,span,p');
        for (const el of list) {
            if (el.children.length !== 0) continue;
            if ((el.textContent || '').trim() !== '听抖音') continue;
            convertListenLabelToDislike(el);
        }
    }

    // Hook DOM 插入管线：在 React 创建"听抖音"按钮节点、插入文档之前同步改写，零延迟无闪烁
    let listenHookInstalled = false;
    function installListenButtonCreationHook() {
        if (listenHookInstalled) return;
        listenHookInstalled = true;
        const origAppend = Node.prototype.appendChild;
        const origInsert = Node.prototype.insertBefore;
        const origReplace = Node.prototype.replaceChild;

        // 返回需要在插入完成后处理的节点数组（文本节点场景），其余场景即时处理返回 null
        function quickPatch(node, parent, deferred) {
            if (!replaceListenWithDislike || !node) return;
            try {
                // 文本节点：插入前先改写 data（零闪烁）；容器处理延后到插入完成后（此时 parent 才有文本内容/父链）
                if (node.nodeType === 3) {
                    if ((node.data || '').trim() === '听抖音') {
                        node.data = '不感兴趣';
                        if (parent && parent.nodeType === 1) deferred.push(parent);
                    }
                    return;
                }
                // DocumentFragment：React 批量插入时逐个检查子节点
                if (node.nodeType === 11) {
                    Array.prototype.forEach.call(node.childNodes, child => quickPatch(child, parent, deferred));
                    return;
                }
                if (node.nodeType !== 1) return;
                // 元素子树：仅当包含"听抖音"文本时才深入处理
                if ((node.textContent || '').indexOf('听抖音') === -1) return;
                patchListenButtonsInSubtree(node);
            } catch (e) { }
        }

        function installHookWrappers() {
            Node.prototype.appendChild = function (child) {
                const deferred = [];
                try { quickPatch(child, this, deferred); } catch (e) { }
                const result = origAppend.apply(this, arguments);
                try {
                    for (const node of deferred) convertListenLabelToDislike(node);
                    if (child && child.nodeType === 1) finishPendingInSubtree(child);
                } catch (e) { }
                return result;
            };
            Node.prototype.insertBefore = function (child, reference) {
                const deferred = [];
                try { quickPatch(child, this, deferred); } catch (e) { }
                const result = origInsert.apply(this, arguments);
                try {
                    for (const node of deferred) convertListenLabelToDislike(node);
                    if (child && child.nodeType === 1) finishPendingInSubtree(child);
                } catch (e) { }
                return result;
            };
            Node.prototype.replaceChild = function (child, oldChild) {
                const deferred = [];
                try { quickPatch(child, this, deferred); } catch (e) { }
                const result = origReplace.apply(this, arguments);
                try {
                    for (const node of deferred) convertListenLabelToDislike(node);
                    if (child && child.nodeType === 1) finishPendingInSubtree(child);
                } catch (e) { }
                return result;
            };
        }
        installHookWrappers();
        console.log('[抖音一键拉黑] 已安装听抖音按钮创建管线 Hook');
    }

    // 入口：安装创建管线 Hook（一次性）+ 转换当前存量按钮（一次性），不再依赖观察器循环替换
    function replaceListenButtonsWithDislike() {
        try {
            installListenButtonCreationHook();
            patchListenButtonsInSubtree(document.body);
        } catch (e) {
            console.error('[抖音一键拉黑] 替换听抖音按钮失败:', e);
        }
    }

    function triggerBlockFromShortcut() {
        // 1. 优先检查焦点所在的按钮
        const focusedBtn = getFocusedBlockButton();
        if (focusedBtn) {
            // 如果焦点在评论区按钮上，检查开关是否开启
            if (focusedBtn.classList.contains('douyin-comment-block-btn')) {
                if (!commentShortcutEnabled) {
                    return false;
                }
            }
            focusedBtn.click();
            return true;
        }

        // 2. 检查鼠标位置下的按钮（指到哪里是哪里）
        const mouseBtn = getBlockButtonAtMouse();
        if (mouseBtn) {
            // 如果是评论区按钮，检查开关
            if (mouseBtn.classList.contains('douyin-comment-block-btn')) {
                if (!commentShortcutEnabled) {
                    return false;
                }
            }
            mouseBtn.click();
            return true;
        }

        // 3. 如果开启了评论区快捷键且鼠标在评论区区域，查找鼠标位置最近的评论区按钮
        if (commentShortcutEnabled && isMouseInCommentArea()) {
            const commentBlockBtns = document.querySelectorAll('.douyin-comment-block-btn');
            if (commentBlockBtns.length > 0) {
                // 找到距离鼠标位置最近的按钮
                let closestBtn = null;
                let closestDistance = Infinity;

                for (const btn of commentBlockBtns) {
                    const rect = btn.getBoundingClientRect();
                    const btnCenterX = rect.left + rect.width / 2;
                    const btnCenterY = rect.top + rect.height / 2;
                    const distance = Math.sqrt(
                        Math.pow(mouseX - btnCenterX, 2) + Math.pow(mouseY - btnCenterY, 2)
                    );

                    if (distance < closestDistance) {
                        closestDistance = distance;
                        closestBtn = btn;
                    }
                }

                if (closestBtn) {
                    console.log('[抖音一键拉黑] 点击最近的评论区按钮，距离:', closestDistance);
                    closestBtn.click();
                    return true;
                }
            }
        }

        // 4. 视频详情页
        if (isVideoDetailPage()) {
            const detailBtn = document.querySelector('.douyin-video-detail-block-btn');
            if (detailBtn) {
                detailBtn.click();
                return true;
            }
        }

        // 5. 直播间
        if (isLiveStreamPage()) {
            const hostBtn = document.querySelector('.live-host-block-btn');
            if (hostBtn) {
                hostBtn.click();
                return true;
            }
        }

        // 6. 推荐页直播间
        const recommendLiveBtn = document.querySelector('.douyin-recommend-live-block-btn');
        if (recommendLiveBtn) {
            recommendLiveBtn.click();
            return true;
        }

        // 7. 默认：首页视频作者 - 找到当前可见的视频按钮
        const visibleBlockBtn = findVisibleBlockButton();
        if (visibleBlockBtn) {
            visibleBlockBtn.click();
            return true;
        }

        return false;
    }

    // 找到当前可见的拉黑按钮（解决刷视频后快捷键拉黑错误作者的问题）
    function findVisibleBlockButton() {
        const blockBtns = document.querySelectorAll('.douyin-block-btn');
        if (blockBtns.length === 0) return null;
        if (blockBtns.length === 1) return blockBtns[0];

        // 首先尝试找到当前活动的视频容器
        const activeVideoContainer = findActiveVideoContainer();
        if (activeVideoContainer) {
            // 在活动视频容器内查找拉黑按钮
            const btnInContainer = activeVideoContainer.querySelector('.douyin-block-btn');
            if (btnInContainer) {
                console.log('[抖音一键拉黑] 在活动视频容器内找到按钮');
                return btnInContainer;
            }
        }

        // 如果无法确定活动容器，使用距离中心最近的方法
        return findClosestButtonToCenter(blockBtns);
    }

    // 查找当前活动的视频容器（360浏览器兼容版）
    function findActiveVideoContainer() {
        try {
            // 方法1：查找正在播放的视频元素
            const videos = document.querySelectorAll('video');
            for (let i = 0; i < videos.length; i++) {
                const video = videos[i];
                // 检查视频是否正在播放且可见（兼容360浏览器）
                if (video && !video.paused && video.currentTime > 0) {
                    const rect = video.getBoundingClientRect();
                    // 视频必须在视口内且足够大（当前视频）
                    if (rect.top >= -rect.height * 0.5 && rect.bottom <= window.innerHeight + rect.height * 0.5) {
                        if (rect.height > 100) { // 确保是主视频而不是小窗口
                            // 向上查找包含该视频的容器
                            let container = video.parentElement;
                            let depth = 0;
                            while (container && depth < 10) {
                                // 检查容器是否包含点赞按钮，确认是视频卡片
                                if (container.querySelector && container.querySelector('[data-e2e="video-player-digg"]')) {
                                    return container;
                                }
                                container = container.parentElement;
                                depth++;
                            }
                        }
                    }
                }
            }

            // 方法2：查找包含可见点赞按钮的容器（当前视频通常有可见的点赞按钮）
            const diggButtons = document.querySelectorAll('[data-e2e="video-player-digg"]');
            for (let i = 0; i < diggButtons.length; i++) {
                const diggBtn = diggButtons[i];
                const rect = diggBtn.getBoundingClientRect();
                let style;
                try {
                    style = window.getComputedStyle(diggBtn);
                } catch (e) {
                    continue; // 360浏览器兼容性处理
                }
                // 点赞按钮必须在视口中心附近且可见
                if (rect.top > window.innerHeight * 0.3 && rect.top < window.innerHeight * 0.8) {
                    const opacity = style.opacity ? parseFloat(style.opacity) : 1;
                    if (style.display !== 'none' && style.visibility !== 'hidden' && opacity > 0.5) {
                        // 向上查找容器
                        let container = diggBtn.parentElement;
                        let depth = 0;
                        while (container && depth < 10) {
                            if (container.querySelector && container.querySelector('.douyin-block-btn')) {
                                return container;
                            }
                            container = container.parentElement;
                            depth++;
                        }
                    }
                }
            }
        } catch (e) {
            console.log('[抖音一键拉黑] 查找活动视频容器时出错:', e);
        }

        return null;
    }

    // 查找距离视口中心最近的按钮（360浏览器兼容版）
    function findClosestButtonToCenter(blockBtns) {
        try {
            const viewportCenterX = window.innerWidth / 2;
            const viewportCenterY = window.innerHeight / 2;

            let bestBtn = null;
            let minDistance = Infinity;

            for (let i = 0; i < blockBtns.length; i++) {
                const btn = blockBtns[i];
                const rect = btn.getBoundingClientRect();

                // 检查按钮是否在视口内且可见
                if (rect.width === 0 || rect.height === 0) continue;
                if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
                if (rect.right < 0 || rect.left > window.innerWidth) continue;

                // 检查按钮是否被隐藏（360浏览器兼容性处理）
                let style;
                try {
                    style = window.getComputedStyle(btn);
                } catch (e) {
                    continue;
                }
                const opacity = style.opacity ? parseFloat(style.opacity) : 1;
                if (style.display === 'none' || style.visibility === 'hidden' || opacity === 0) continue;

                // 计算按钮中心点
                const btnCenterX = rect.left + rect.width / 2;
                const btnCenterY = rect.top + rect.height / 2;

                // 计算与视口中心的距离
                const distanceToCenter = Math.sqrt(
                    Math.pow(btnCenterX - viewportCenterX, 2) +
                    Math.pow(btnCenterY - viewportCenterY, 2)
                );

                if (distanceToCenter < minDistance) {
                    minDistance = distanceToCenter;
                    bestBtn = btn;
                }
            }

            if (bestBtn) {
                console.log('[抖音一键拉黑] 选中距离中心最近的按钮，距离:', minDistance);
            }

            return bestBtn || blockBtns[0];
        } catch (e) {
            console.log('[抖音一键拉黑] 查找最近按钮时出错:', e);
            return blockBtns[0];
        }
    }

    function handleShortcutKey(e) {
        const pressedKey = normalizeKey(e.key);
        const savedKey = normalizeKey(blockShortcutKey);

        // 检查修饰键是否匹配
        const modifiersMatch =
            (!!blockShortcutModifiers.ctrl === e.ctrlKey) &&
            (!!blockShortcutModifiers.alt === e.altKey) &&
            (!!blockShortcutModifiers.shift === e.shiftKey) &&
            (!!blockShortcutModifiers.meta === e.metaKey);

        if (pressedKey === savedKey && modifiersMatch) {
            if (isInInputMode()) {
                return;
            }
            e.preventDefault();

            // 启动长按批量检测
            startBatchBlock();
        }
    }

    function openBlockSettings() {
        console.log('[抖音一键拉黑] 尝试打开设置面板');

        if (document.querySelector('.douyin-block-settings-overlay')) {
            console.log('[抖音一键拉黑] 设置面板已存在');
            return;
        }

        const overlay = document.createElement('div');
        overlay.className = 'douyin-block-settings-overlay';
        overlay.innerHTML = `
            <div class="douyin-block-settings-panel" style="max-height: 88vh; overflow-y: auto; width: 420px;">
                <div class="douyin-block-settings-title">
                    <span>插件设置</span>
                    <span class="douyin-block-settings-close">×</span>
                </div>
                <div class="douyin-block-settings-tabs">
                    <button class="douyin-block-settings-tab active" data-tab="settings">功能设置</button>
                    <button class="douyin-block-settings-tab" data-tab="about">关于</button>
                </div>

                <!-- 功能设置标签页 -->
                <div class="douyin-block-settings-tab-content active" id="tab-settings">
                    <div class="douyin-block-settings-row">
                        <span class="douyin-block-settings-label">快捷键</span>
                        <input type="text" class="douyin-block-settings-input" id="block-shortcut-input" value="${getShortcutDisplayName()}" placeholder="按组合键">
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1;">长按触发批量时间<br><span style="font-size: 11px; color: #888;">（按住快捷键多久后进入批量拉黑，单位：毫秒，最小 500）</span></span>
                        <input type="number" min="500" max="60000" step="100" class="douyin-block-settings-input" id="longpress-input" value="${batchLongPressMs}" style="width:90px;">
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1;">批量并发数量<br><span style="font-size: 11px; color: #888;">（同时拉黑多少个用户，建议 3-15，过高可能触发风控）</span></span>
                        <input type="number" min="1" max="50" step="1" class="douyin-block-settings-input" id="concurrency-input" value="${batchConcurrency}" style="width:90px;">
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #333;">
                        <span class="douyin-block-settings-label" style="flex: 1;">批量拉黑后拉黑视频作者（失效）<br><span style="font-size: 11px; color: #888;">（暂不可用，失效，存在问题）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="author-block-toggle" ${blockVideoAuthorAfterBatch ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="author-block-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1;">允许快捷键拉黑评论区用户<br><span style="font-size: 11px; color: #888;">（关闭后快捷键不会拉黑评论区用户）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="comment-shortcut-toggle" ${commentShortcutEnabled ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="comment-shortcut-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #333;">
                        <span class="douyin-block-settings-label" style="flex: 1;">显示场景拉黑按钮<br><span style="font-size: 11px; color: #888;">（选择在哪些场景显示拉黑按钮）</span></span>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px; padding-left: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1; font-size: 13px;">评论区</span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="enable-comment-block" ${enableCommentBlock ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px; padding-left: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1; font-size: 13px;">推荐视频</span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="enable-recommend-block" ${enableRecommendBlock ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px; padding-left: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1; font-size: 13px;">弹幕</span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="enable-danmu-block" ${enableDanmuBlock ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px; padding-left: 24px;">
                        <span class="douyin-block-settings-label" style="flex: 1; font-size: 12px; color: #aaa;">右键弹幕跳转主页</span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="enable-danmu-right-click" ${enableDanmuRightClick ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px; padding-left: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1; font-size: 13px;">直播间</span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="enable-live-block" ${enableLiveBlock ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px; padding-left: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1; font-size: 13px;">视频详情</span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="enable-video-detail-block" ${enableVideoDetailBlock ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #333;">
                        <span class="douyin-block-settings-label" style="flex: 1;">关键词自动拉黑<br><span style="font-size: 11px; color: #888;">（评论命中关键词自动拉黑该用户）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="word-block-toggle" ${blockWordEnabled ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="word-block-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 12px; align-items: flex-start;">
                        <span class="douyin-block-settings-label" style="flex: 1; padding-right: 10px;">屏蔽词列表<br><span style="font-size: 11px; color: #888;">（一行一个关键词，命中即拉黑）</span></span>
                    </div>
                    <textarea id="block-words-input" placeholder="一行一个关键词" style="width:100%;min-height:90px;max-height:160px;box-sizing:border-box;background:#2a2a2a;color:#fff;border:1px solid #333;border-radius:6px;padding:8px;font-size:13px;line-height:1.5;resize:vertical;font-family:inherit;">${blockWords.map(w => escapeHtml(w)).join('\n')}</textarea>
                    <div class="douyin-block-settings-row" style="margin-top: 8px;">
                        <span class="douyin-block-settings-label" style="flex: 1;">命中后隐藏该评论/弹幕<br><span style="font-size: 11px; color: #888;">（开启即隐藏命中内容；未开启“关键词自动拉黑”时只隐藏不拉黑）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="word-hide-toggle" ${hideCommentsOnBlockWord ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="word-hide-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #333;">
                        <span class="douyin-block-settings-label" style="flex: 1;">记录拉黑操作<br><span style="font-size: 11px; color: #888;">（开启后所有拉黑的用户会保存到日志，可查看/清除）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="log-block-toggle" ${logBlockedEnabled ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="log-block-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #333;">
                        <span class="douyin-block-settings-label" style="flex: 1;">拉黑后自动触发不感兴趣<br><span style="font-size: 11px; color: #888;">（拉黑用户后自动对该内容执行不感兴趣操作）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="auto-dislike-toggle" ${autoDislikeOnBlock ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="auto-dislike-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 12px;">
                        <span class="douyin-block-settings-label" style="flex: 1;">替换听抖音按钮为不感兴趣<br><span style="font-size: 11px; color: #888;">（将视频下方的"听抖音"按钮替换为"不感兴趣"按钮）</span></span>
                        <label class="douyin-block-settings-switch">
                            <input type="checkbox" id="replace-listen-toggle" ${replaceListenWithDislike ? 'checked' : ''}>
                            <span class="douyin-block-settings-slider" id="replace-listen-slider"></span>
                        </label>
                    </div>
                    <div class="douyin-block-settings-row" style="margin-top: 8px;">
                        <button id="open-block-log-btn" class="douyin-block-settings-save" style="background:#2a2a2a;margin-top:0;flex:1;">查看拉黑记录（${blockLog.length}）</button>
                    </div>
                    <div class="douyin-block-settings-hint">
                        点击输入框后按组合键设置<br>
                        支持: Ctrl+Q, Alt+Q, Ctrl+Alt+Q, Shift+F4 等<br>
                        右键点击拉黑按钮可打开设置<br>
                        按 ESC 或点击空白处关闭，修改自动保存<br><br>
                        <b style="color:#ccc;">长按快捷键可批量拉黑评论区所有用户，松开后收尾</b>
                    </div>
                </div>

                <!-- 关于标签页 -->
                <div class="douyin-block-settings-tab-content" id="tab-about" style="display: none;">
                    <div class="douyin-about-section">
                        <div class="douyin-about-author-card">
                            <img src="https://avatars.githubusercontent.com/u/178802469?v=4&size=64" alt="作者头像" class="douyin-about-avatar">
                            <div class="douyin-about-author-info">
                                <div class="douyin-about-author-name">Lun.</div>
                                <div class="douyin-about-author-role">插件作者 / Developer</div>
                            </div>
                        </div>
                    </div>

                    <div class="douyin-about-section">
                        <div class="douyin-about-section-title">插件信息</div>
                        <div class="douyin-about-info-item">
                            <div class="douyin-about-info-icon">📦</div>
                            <div class="douyin-about-info-content">
                                <div class="douyin-about-info-label">插件名称</div>
                                <div class="douyin-about-info-value">抖音一键拉黑 <span class="douyin-about-version-badge">v6.0</span></div>
                            </div>
                        </div>
                        <div class="douyin-about-info-item">
                            <div class="douyin-about-info-icon">📄</div>
                            <div class="douyin-about-info-content">
                                <div class="douyin-about-info-label">开源协议</div>
                                <div class="douyin-about-info-value">MIT License</div>
                            </div>
                        </div>
                        <div class="douyin-about-info-item">
                            <div class="douyin-about-info-icon">✉️</div>
                            <div class="douyin-about-info-content">
                                <div class="douyin-about-info-label">联系邮箱</div>
                                <div class="douyin-about-info-value"><a href="mailto:admin@lunos.vip">admin@lunos.vip</a></div>
                            </div>
                        </div>
                    </div>

                    <div class="douyin-about-section">
                        <div class="douyin-about-section-title">相关链接</div>
                        <div class="douyin-about-links">
                            <a href="https://github.com/Lun-OS/Tampermonkey-Douyin_BlockPlus" target="_blank" class="douyin-about-link-btn">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
                                GitHub
                            </a>
                            <a href="https://greasyfork.org/zh-CN/scripts/575489-%E6%8A%96%E9%9F%B3%E4%B8%80%E9%94%AE%E6%8B%89%E9%BB%91" target="_blank" class="douyin-about-link-btn">
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a7 7 0 100 14A7 7 0 008 1zm0 13A6 6 0 118 2a6 6 0 010 12z"/><path d="M8 4a.75.75 0 01.75.75v3.5h2.5a.75.75 0 010 1.5h-3.5a.75.75 0 01-.75-.75v-4.5A.75.75 0 018 4z"/></svg>
                                GreasyFork
                            </a>
                        </div>
                    </div>

                    <div class="douyin-about-section">
                        <div class="douyin-about-section-title">功能特性</div>
                        <div style="font-size: 13px; color: #aaa; line-height: 1.8;">
                            • 快捷键一键拉黑视频/评论/弹幕作者<br>
                            • 长按快捷键批量拉黑评论区所有用户<br>
                            • 关键词自动识别并拉黑违规用户<br>
                            • 支持直播间的用户拉黑<br>
                            • 拉黑操作日志记录与管理<br>
                            • 完全本地运行，保护隐私安全
                        </div>
                    </div>

                    <div style="text-align: center; margin-top: 20px; padding-top: 16px; border-top: 1px solid #333;">
                        <div style="font-size: 12px; color: #666;">
                            Made with  by Lun. | 本插件与抖音官方无关
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        console.log('[抖音一键拉黑] 设置面板已添加到页面');

        // 标签页切换逻辑
        const tabs = overlay.querySelectorAll('.douyin-block-settings-tab');
        const tabContents = overlay.querySelectorAll('.douyin-block-settings-tab-content');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.dataset.tab;

                // 切换标签按钮状态
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // 切换内容显示
                tabContents.forEach(content => {
                    content.style.display = 'none';
                    content.classList.remove('active');
                });
                const targetContent = overlay.querySelector(`#tab-${targetTab}`);
                if (targetContent) {
                    targetContent.style.display = 'block';
                    targetContent.classList.add('active');
                }
            });
        });

        const input = overlay.querySelector('#block-shortcut-input');
        const closeBtn = overlay.querySelector('.douyin-block-settings-close');
        const commentToggle = overlay.querySelector('#comment-shortcut-toggle');
        const longpressInput = overlay.querySelector('#longpress-input');
        const concurrencyInput = overlay.querySelector('#concurrency-input');
        const authorToggle = overlay.querySelector('#author-block-toggle');
        const wordToggle = overlay.querySelector('#word-block-toggle');
        const wordsInput = overlay.querySelector('#block-words-input');
        const wordHideToggle = overlay.querySelector('#word-hide-toggle');
        const logToggle = overlay.querySelector('#log-block-toggle');
        const openLogBtn = overlay.querySelector('#open-block-log-btn');
        // 场景开关
        const enableDanmuToggle = overlay.querySelector('#enable-danmu-block');
        const enableLiveToggle = overlay.querySelector('#enable-live-block');
        const enableCommentToggle = overlay.querySelector('#enable-comment-block');
        const enableRecommendToggle = overlay.querySelector('#enable-recommend-block');
        const enableVideoDetailToggle = overlay.querySelector('#enable-video-detail-block');

        // 临时存储当前设置
        let tempKey = blockShortcutKey;
        let tempModifiers = { ...blockShortcutModifiers };
        let tempCommentEnabled = commentShortcutEnabled;
        let tempLongPressMs = batchLongPressMs;
        let tempConcurrency = batchConcurrency;
        let tempAuthorBlock = blockVideoAuthorAfterBatch;
        let tempWordEnabled = blockWordEnabled;
        let tempWordsText = wordsInput.value;
        let tempHideOnWord = hideCommentsOnBlockWord; // 独立于“关键词自动拉黑”
        let tempLogEnabled = logBlockedEnabled;
        // 场景开关临时变量
        let tempEnableDanmu = enableDanmuBlock;
        let tempEnableLive = enableLiveBlock;
        let tempEnableComment = enableCommentBlock;
        let tempEnableRecommend = enableRecommendBlock;
        let tempEnableVideoDetail = enableVideoDetailBlock;
        let tempEnableDanmuRightClick = enableDanmuRightClick;
        let tempAutoDislikeOnBlock = autoDislikeOnBlock;
        let tempReplaceListenWithDislike = replaceListenWithDislike;

        input.focus();
        input.select();

        // 评论区开关切换
        commentToggle.addEventListener('change', (e) => {
            tempCommentEnabled = e.target.checked;
        });

        // 作者拉黑开关切换
        authorToggle.addEventListener('change', (e) => {
            tempAuthorBlock = e.target.checked;
        });

        // 关键词开关切换
        wordToggle.addEventListener('change', (e) => {
            tempWordEnabled = e.target.checked;
        });

        // 命中后隐藏开关（独立于“关键词自动拉黑”：只控制是否隐藏，不控制是否拉黑）
        wordHideToggle.addEventListener('change', (e) => {
            tempHideOnWord = e.target.checked;
        });

        // 日志开关
        logToggle.addEventListener('change', (e) => {
            tempLogEnabled = e.target.checked;
        });

        // 场景开关事件监听
        if (enableDanmuToggle) {
            enableDanmuToggle.addEventListener('change', (e) => {
                tempEnableDanmu = e.target.checked;
            });
        }
        if (enableLiveToggle) {
            enableLiveToggle.addEventListener('change', (e) => {
                tempEnableLive = e.target.checked;
            });
        }
        if (enableCommentToggle) {
            enableCommentToggle.addEventListener('change', (e) => {
                tempEnableComment = e.target.checked;
            });
        }
        if (enableRecommendToggle) {
            enableRecommendToggle.addEventListener('change', (e) => {
                tempEnableRecommend = e.target.checked;
            });
        }
        if (enableVideoDetailToggle) {
            enableVideoDetailToggle.addEventListener('change', (e) => {
                tempEnableVideoDetail = e.target.checked;
            });
        }
        // 弹幕右键跳转开关
        const enableDanmuRightClickToggle = overlay.querySelector('#enable-danmu-right-click');
        if (enableDanmuRightClickToggle) {
            enableDanmuRightClickToggle.addEventListener('change', (e) => {
                tempEnableDanmuRightClick = e.target.checked;
            });
        }

        // 拉黑后自动触发不感兴趣开关
        const autoDislikeToggle = overlay.querySelector('#auto-dislike-toggle');
        if (autoDislikeToggle) {
            autoDislikeToggle.addEventListener('change', (e) => {
                tempAutoDislikeOnBlock = e.target.checked;
            });
        }

        // 替换听抖音按钮为不感兴趣按钮开关
        const replaceListenToggle = overlay.querySelector('#replace-listen-toggle');
        if (replaceListenToggle) {
            replaceListenToggle.addEventListener('change', (e) => {
                tempReplaceListenWithDislike = e.target.checked;
            });
        }

        // 关键词 textarea
        wordsInput.addEventListener('input', (e) => {
            tempWordsText = e.target.value;
        });

        // 长按时间输入实时校验
        longpressInput.addEventListener('input', (e) => {
            const v = parseInt(e.target.value, 10);
            if (Number.isFinite(v) && v >= 500 && v <= 60000) {
                tempLongPressMs = v;
                longpressInput.style.borderColor = '#333';
            } else {
                longpressInput.style.borderColor = '#ff4444';
            }
        });

        // 并发数输入实时校验
        concurrencyInput.addEventListener('input', (e) => {
            const v = parseInt(e.target.value, 10);
            if (Number.isFinite(v) && v >= 1 && v <= 50) {
                tempConcurrency = v;
                concurrencyInput.style.borderColor = '#333';
            } else {
                concurrencyInput.style.borderColor = '#ff4444';
            }
        });

        // 打开拉黑记录页
        openLogBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeSettingsAndSave();
            openBlockLogPage();
        });

        // 应用并保存当前临时设置（关闭设置面板时自动保存）
        function applyAndSaveSettings() {
            // 快捷键为空时保留原快捷键，避免关闭被阻塞
            const finalKey = tempKey || blockShortcutKey;
            const finalLongPress = Math.max(500, Math.min(60000, tempLongPressMs || 5000));
            const finalConcurrency = Math.max(1, Math.min(50, tempConcurrency || 10));

            try {
                blockShortcutKey = finalKey;
                blockShortcutModifiers = { ...tempModifiers };
                commentShortcutEnabled = !!tempCommentEnabled;
                batchLongPressMs = finalLongPress;
                batchConcurrency = finalConcurrency;
                blockVideoAuthorAfterBatch = !!tempAuthorBlock;
                blockWordEnabled = !!tempWordEnabled;
                blockWords = (tempWordsText || '').split('\n').map(s => s.trim()).filter(Boolean);
                hideCommentsOnBlockWord = !!tempHideOnWord;
                logBlockedEnabled = !!tempLogEnabled;
                // 保存场景开关设置
                enableDanmuBlock = !!tempEnableDanmu;
                enableLiveBlock = !!tempEnableLive;
                enableCommentBlock = !!tempEnableComment;
                enableRecommendBlock = !!tempEnableRecommend;
                enableVideoDetailBlock = !!tempEnableVideoDetail;
                enableDanmuRightClick = !!tempEnableDanmuRightClick;
                // 保存新设置
                autoDislikeOnBlock = !!tempAutoDislikeOnBlock;
                replaceListenWithDislike = !!tempReplaceListenWithDislike;

                localStorage.setItem(STORAGE_KEY, blockShortcutKey);
                localStorage.setItem(STORAGE_MODIFIERS_KEY, JSON.stringify(blockShortcutModifiers));
                localStorage.setItem(STORAGE_COMMENT_SHORTCUT_KEY, commentShortcutEnabled);
                localStorage.setItem(STORAGE_LONG_PRESS_MS, String(batchLongPressMs));
                localStorage.setItem(STORAGE_BATCH_CONCURRENCY, String(batchConcurrency));
                localStorage.setItem(STORAGE_BLOCK_VIDEO_AUTHOR, String(blockVideoAuthorAfterBatch));
                localStorage.setItem(STORAGE_BLOCK_WORD_ENABLED, String(blockWordEnabled));
                saveBlockWords();
                localStorage.setItem(STORAGE_HIDE_ON_BLOCK_WORD, String(hideCommentsOnBlockWord));
                localStorage.setItem(STORAGE_LOG_BLOCKED, String(logBlockedEnabled));
                // 保存场景开关到 localStorage
                localStorage.setItem(STORAGE_ENABLE_DANMU_BLOCK, String(enableDanmuBlock));
                localStorage.setItem(STORAGE_ENABLE_LIVE_BLOCK, String(enableLiveBlock));
                localStorage.setItem(STORAGE_ENABLE_COMMENT_BLOCK, String(enableCommentBlock));
                localStorage.setItem(STORAGE_ENABLE_RECOMMEND_BLOCK, String(enableRecommendBlock));
                localStorage.setItem(STORAGE_ENABLE_VIDEO_DETAIL_BLOCK, String(enableVideoDetailBlock));
                localStorage.setItem(STORAGE_ENABLE_DANMU_RIGHT_CLICK, String(enableDanmuRightClick));
                localStorage.setItem(STORAGE_AUTO_DISLIKE_ON_BLOCK, String(autoDislikeOnBlock));
                localStorage.setItem(STORAGE_REPLACE_LISTEN_WITH_DISLIKE, String(replaceListenWithDislike));

                showToast('设置已保存');
                // 立即应用：听抖音按钮替换（开启后立即替换并启动监听）
                if (replaceListenWithDislike) {
                    try {
                        replaceListenButtonsWithDislike();
                    } catch (e) { console.error('[抖音一键拉黑] 即时替换听抖音按钮失败:', e); }
                }
                // 保存后立即对新评论/已加载弹幕生效
                processAllCommentsForBlockWord();
                processAllDanmu();
                processDanmakuDataListForBlockWord();
                return true;
            } catch (err) {
                console.error('[抖音一键拉黑] 保存设置失败:', err);
                showToast('保存失败：' + (err && err.message ? err.message : '未知错误'));
                return false;
            }
        }

        // 关闭设置面板并自动保存
        function closeSettingsAndSave() {
            applyAndSaveSettings();
            overlay.remove();
        }

        closeBtn.addEventListener('click', () => closeSettingsAndSave());
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeSettingsAndSave();
        });

        // 面板整体键盘：Tab 焦点循环、Enter 关闭并自动保存
        overlay.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target !== input) {
                e.preventDefault();
                closeSettingsAndSave();
            }
        });

        input.addEventListener('keydown', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (e.key === 'Enter') {
                e.preventDefault();
                closeSettingsAndSave();
                return;
            }
            if (e.key === 'Escape') {
                closeSettingsAndSave();
                return;
            }

            // 获取修饰键状态
            const modifiers = {
                ctrl: e.ctrlKey,
                alt: e.altKey,
                shift: e.shiftKey,
                meta: e.metaKey
            };

            // 获取主键（排除修饰键本身）
            const normalizedKey = normalizeKey(e.key);
            const isModifierKey = ['CONTROL', 'ALT', 'SHIFT', 'META'].includes(normalizedKey);

            if (!isModifierKey && normalizedKey) {
                tempKey = normalizedKey;
                tempModifiers = modifiers;
                input.value = getKeyDisplayName(normalizedKey, modifiers);
            }
        });
    }

    document.addEventListener('keydown', handleShortcutKey);

    // ===== keyup 监听：用于检测长按结束 =====
    document.addEventListener('keyup', (e) => {
        const pressedKey = normalizeKey(e.key);
        const savedKey = normalizeKey(blockShortcutKey);
        if (pressedKey === savedKey) {
            stopBatchBlock();
        }
    });

    // 注册油猴菜单命令
    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('设置拉黑快捷键', openBlockSettings);
        GM_registerMenuCommand('查看拉黑记录', openBlockLogPage);
        console.log('[抖音一键拉黑] 已注册油猴菜单命令');
    }

    // 监听抖音快捷键设置面板，插入拉黑快捷键设置
    function insertBlockShortcutIntoDouyinSettings() {
        // 查找包含"键盘快捷键"文本的元素
        const allElements = document.querySelectorAll('*');
        let settingsPanel = null;

        for (const el of allElements) {
            if (el.children && el.children.length > 0) {
                for (const child of el.children) {
                    if (child.textContent && child.textContent.trim() === '键盘快捷键') {
                        // 向上查找面板容器
                        let parent = el;
                        for (let i = 0; i < 5 && parent; i++) {
                            if (parent.offsetWidth > 300 && parent.offsetHeight > 200) {
                                settingsPanel = parent;
                                break;
                            }
                            parent = parent.parentElement;
                        }
                        if (settingsPanel) break;
                    }
                }
            }
            if (settingsPanel) break;
        }

        if (!settingsPanel) return;

        // 检查是否已插入我们的设置
        if (settingsPanel.querySelector('.douyin-block-shortcut-setting')) {
            return;
        }

        // 查找"功能类"区域
        let functionSection = null;
        const allDivs = settingsPanel.querySelectorAll('div');

        for (const div of allDivs) {
            // 查找直接包含"功能类"文本的子元素
            for (const child of div.children) {
                if (child.tagName === 'DIV' && child.textContent && child.textContent.trim() === '功能类') {
                    functionSection = div;
                    break;
                }
            }
            if (functionSection) break;
        }

        if (functionSection) {
            // 创建拉黑快捷键设置行
            const settingRow = document.createElement('div');
            settingRow.className = 'douyin-block-shortcut-setting';
            settingRow.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 12px 16px;
                margin: 4px 0;
                border-radius: 8px;
                background: rgba(255,255,255,0.05);
                cursor: pointer;
                transition: background 0.2s;
            `;
            settingRow.innerHTML = `
                <span style="font-size: 14px; color: #fff;">拉黑配置</span>
                <span style="font-size: 14px; color: #fe2c55; font-weight: 500;">${getShortcutDisplayName()}</span>
            `;

            // 绑定点击事件
            settingRow.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                openBlockSettings();
            });

            // 添加到功能类区域末尾
            functionSection.appendChild(settingRow);

            console.log('[抖音一键拉黑] 已插入快捷键设置到抖音设置面板');
        }
    }

    // 使用 MutationObserver 监听设置面板的出现
    let settingsObserver = null;

    function startSettingsObserver() {
        if (settingsObserver) return;

        settingsObserver = new MutationObserver((mutations) => {
            let shouldCheck = false;

            for (const mutation of mutations) {
                if (mutation.type === 'childList') {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            // 检查是否是设置面板或包含设置面板
                            const text = node.textContent || '';
                            if (text.includes('键盘快捷键') && text.includes('功能类')) {
                                shouldCheck = true;
                                break;
                            }
                        }
                    }
                }
                if (shouldCheck) break;
            }

            if (shouldCheck) {
                setTimeout(insertBlockShortcutIntoDouyinSettings, 200);
            }
        });

        settingsObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // 启动监听
    startSettingsObserver();

    // 页面加载完成后初始化
    function startInitialization() {
        // 先检查是否已同意免责声明
        if (checkDisclaimerAgreed()) {
            userAgreedDisclaimer = true;
            init();
            observeNewVideos();
            // 启动 SPA 路由变化监听（必须晚于 init，避免被前几次初始化触发的 pushState 干扰）
            setupUrlChangeListener();
        } else {
            // 显示免责声明弹窗
            setTimeout(() => {
                showDisclaimerDialog();
            }, 500);
        }
    }

    // ========== SPA 路由变化监听（解决"从推荐页跳直播间不触发功能"） ==========
    let _lastHandledUrl = location.href;
    let _reinitTimer = null;

    function reinitAfterUrlChange() {
        if (!userAgreedDisclaimer) return;

        // 1. 直播页：初始化直播间相关功能
        if (isLiveStreamPage()) {
            console.log('[抖音一键拉黑] URL 切换到直播间页，重新初始化直播功能');
            setTimeout(() => {
                try { insertButtonsForLiveStreamComments(); } catch (e) { console.log(e); }
                try { insertButtonForLiveStreamHost(); } catch (e) { console.log(e); }
                try { setupLiveStreamChatObserver(); } catch (e) { console.log(e); }
            }, 500);
            // 再次延迟，确保播放器加载完成
            setTimeout(() => {
                try { insertButtonForLiveStreamHost(); } catch (e) { console.log(e); }
            }, 2000);
        }
        // 2. 视频详情页：初始化视频作者拉黑按钮
        else if (isVideoDetailPage()) {
            console.log('[抖音一键拉黑] URL 切换到视频详情页，重新初始化');
            setTimeout(() => {
                try { insertButtonForVideoDetailPage(); } catch (e) { console.log(e); }
                try { insertButtonsForAll(); } catch (e) { console.log(e); }
            }, 500);
        }
        // 3. 推荐页：插入直播卡片按钮
        else {
            console.log('[抖音一键拉黑] URL 切换到推荐页，刷新直播卡片按钮');
            setTimeout(() => {
                try { insertButtonForRecommendLiveStream(); } catch (e) { console.log(e); }
                try { insertButtonsForAll(); } catch (e) { console.log(e); }
                // 确保创建管线 Hook 已安装（幂等），新渲染的按钮将在插入时被即时转换
                if (replaceListenWithDislike) {
                    replaceListenButtonsWithDislike();
                }
            }, 500);
        }
    }

    function handleUrlChange() {
        const newUrl = location.href;
        if (newUrl === _lastHandledUrl) return;
        const oldUrl = _lastHandledUrl;
        _lastHandledUrl = newUrl;
        console.log('[抖音一键拉黑] 检测到 URL 变化:', oldUrl, '->', newUrl);

        if (_reinitTimer) clearTimeout(_reinitTimer);
        // 防抖：等待 SPA 渲染稳定后再初始化
        _reinitTimer = setTimeout(reinitAfterUrlChange, 300);
    }

    function setupUrlChangeListener() {
        // 1. 监听浏览器前进/后退
        window.addEventListener('popstate', handleUrlChange);

        // 2. Hook pushState / replaceState（抖音 SPA 主要走这两个）
        try {
            const origPush = history.pushState;
            const origReplace = history.replaceState;
            history.pushState = function (...args) {
                const ret = origPush.apply(this, args);
                handleUrlChange();
                return ret;
            };
            history.replaceState = function (...args) {
                const ret = origReplace.apply(this, args);
                handleUrlChange();
                return ret;
            };
        } catch (e) {
            console.log('[抖音一键拉黑] hook history 失败:', e);
        }

        // 3. 兜底：监听 hashchange
        window.addEventListener('hashchange', handleUrlChange);

        // 4. 兜底：定期轮询 URL（捕获其它漏网情况，如 location 直接赋值）
        setInterval(() => {
            if (location.href !== _lastHandledUrl) handleUrlChange();
        }, 1000);

        console.log('[抖音一键拉黑] SPA 路由变化监听已启动');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            console.log('[抖音一键拉黑] DOMContentLoaded');
            setTimeout(startInitialization, 1000);
        });
    } else {
        console.log('[抖音一键拉黑] 页面已加载');
        setTimeout(startInitialization, 1000);
    }

    console.log('[抖音一键拉黑] v6.0 关键词拉黑 + 拉黑日志版脚本加载完成');
    console.log('[抖音一键拉黑] 当前快捷键: ' + getShortcutDisplayName());
    console.log('[抖音一键拉黑] 长按 >5秒 可批量拉黑评论区所有用户');
    console.log('[抖音一键拉黑] 右键点击拉黑按钮可打开设置面板');
    console.log('[抖音一键拉黑] 360浏览器兼容性优化已启用');


console.log(
  '%c作者: Lun.%c | %chttps://github.com/Lun-OS',
  'color: #ff6b6b; font-size: 1.2em; font-weight: bold; text-shadow: 0 0 2px #ff6b6b;',
  'color: #ccc; font-weight: normal;',
  'color: #5f9ea0; text-decoration: underline; font-style: italic;'
);


})();

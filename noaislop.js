// ==UserScript==
// @name         NoAIslop
// @namespace    https://github.com/GreenDic/Tampermonkey-NoAIslop
// @version      0.2
// @description  自动检测抖音网页版 AIGC 声明标签并跳过/写入官方黑名单（同步App），保留评论区一键拉黑按钮与免责声明。基于 Lun-OS/Tampermonkey-Douyin_BlockPlus (MIT) 改写。
// @author       GreenDic
// @match        https://www.douyin.com/*
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      www-hj.douyin.com
// @connect      www.douyin.com
// @license      LicenseRef-MITNC-1.0
// @run-at       document-end
// @downloadURL  https://raw.githubusercontent.com/GreenDic/Tampermonkey-NoAIslop/main/noaislop.js
// @updateURL    https://raw.githubusercontent.com/GreenDic/Tampermonkey-NoAIslop/main/noaislop.js
// ==/UserScript==

/*
 * Upstream Attribution:
 * Core block API, React Fiber extraction, comment block button & disclaimer framework derived from
 * https://github.com/Lun-OS/Tampermonkey-Douyin_BlockPlus (Copyright (c) Lun., MIT License).
 * AI label classification inspired by https://github.com/Frequenk/douyin-enhancer-userscript (idea reference only).
 *
 * Modifications & AIGC shield module licensed under MITNC-1.0
 * (https://github.com/the-shop/mitnc — SPDX: LicenseRef-MITNC-1.0).
 */

(function () {
  'use strict';

  const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  // ==================== 样式 ====================
  GM_addStyle(`
    .dy-aigc-toast{position:fixed;top:64px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.85);color:#fff;padding:10px 20px;border-radius:8px;font-size:13px;z-index:2147483647;pointer-events:none;box-shadow:0 4px 16px rgba(0,0,0,.35);animation:dyAigcFade 2.2s ease forwards}
    @keyframes dyAigcFade{0%{opacity:0;transform:translateX(-50%) translateY(-6px)}15%{opacity:1;transform:translateX(-50%) translateY(0)}80%{opacity:1}100%{opacity:0}}
    .douyin-comment-block-btn{display:inline-flex!important;align-items:center;justify-content:center;cursor:pointer;padding:4px;border-radius:4px;background:transparent;transition:all .2s;position:relative;vertical-align:middle;margin-left:4px;flex-shrink:0;user-select:none}
    .douyin-comment-block-btn *{pointer-events:none}
    .douyin-comment-block-btn .block-icon{width:20px;height:20px;display:flex;align-items:center;justify-content:center}
    .douyin-comment-block-btn .block-icon svg{width:16px;height:16px;fill:#61666d;transition:all .2s ease}
    .douyin-comment-block-btn:hover .block-icon svg{fill:#fff;filter:drop-shadow(0 0 6px rgba(255,255,255,.9));transform:scale(1.15)}
    .douyin-comment-block-btn.blocked .block-icon svg path{fill:#ff4444!important}
    .douyin-comment-block-btn.blocked:hover .block-icon svg path{fill:#ff6666!important}
    .douyin-comment-block-btn.blocked{background:rgba(255,68,68,.1)!important;border-radius:4px}
    @media(prefers-color-scheme:dark){.douyin-comment-block-btn .block-icon svg{fill:#a0a0a0}}
    .douyin-disclaimer-overlay{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;background:rgba(0,0,0,.85)!important;z-index:2147483647!important;display:flex!important;align-items:center!important;justify-content:center!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif!important}
    .douyin-disclaimer-panel{background:#1a1a1a!important;border-radius:16px!important;max-width:520px!important;width:90%!important;color:#fff!important;box-shadow:0 12px 40px rgba(0,0,0,.5)!important;border:1px solid #333!important;max-height:90vh!important;display:flex!important;flex-direction:column!important;overflow:hidden!important}
    .douyin-disclaimer-header{padding:20px 24px 14px;border-bottom:1px solid #333;flex-shrink:0}
    .douyin-disclaimer-title{font-size:19px;font-weight:700;text-align:center;color:#fe2c55}
    .douyin-disclaimer-scroll-area{flex:1;overflow-y:auto;padding:18px 24px;max-height:52vh}
    .douyin-disclaimer-content{font-size:14px;line-height:1.75;color:#ddd}
    .douyin-disclaimer-content p{margin:0 0 12px}
    .douyin-disclaimer-content .highlight{color:#fe2c55;font-weight:600}
    .douyin-disclaimer-content .safe{color:#4ade80;font-weight:600}
    .douyin-disclaimer-warning{background:rgba(254,44,85,.1);border-left:3px solid #fe2c55;padding:10px 14px;margin:14px 0 4px;border-radius:0 8px 8px 0;font-size:13px;color:#ff6b7a}
    .douyin-disclaimer-footer{padding:14px 24px 20px;border-top:1px solid #333;flex-shrink:0}
    .douyin-disclaimer-footer-text{font-size:11px;color:#888;text-align:center;margin-bottom:12px;line-height:1.5}
    .douyin-disclaimer-buttons{display:flex;gap:12px}
    .douyin-disclaimer-btn{flex:1;padding:12px 18px;border:none;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;transition:all .2s}
    .douyin-disclaimer-btn-agree{background:#fe2c55;color:#fff}
    .douyin-disclaimer-btn-agree:hover{background:#e6254b}
    .douyin-disclaimer-btn-disagree{background:#2a2a2a;color:#aaa;border:1px solid #444}
    .douyin-disclaimer-btn-disagree:hover{background:#333;color:#fff}
  `);

  function showToast(message) {
    if (!document.body) return;
    const t = document.createElement('div');
    t.className = 'dy-aigc-toast';
    t.textContent = message;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  function isVideoDetailPage() {
    return location.pathname.startsWith('/video/');
  }

  function isInInputMode() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || el.isContentEditable || el.hasAttribute('contenteditable');
  }

  // ==================== 免责声明 ====================
  const DISCLAIMER_KEY = 'dy-aigc-blocker-disclaimer-agreed';
  let userAgreedDisclaimer = false;
  let appStarted = false;

  function checkDisclaimerAgreed() {
    try { return localStorage.getItem(DISCLAIMER_KEY) === 'true'; } catch { return false; }
  }

  function showDisclaimerDialog() {
    if (checkDisclaimerAgreed()) { userAgreedDisclaimer = true; return true; }
    if (document.querySelector('.douyin-disclaimer-overlay')) return false;

    const overlay = document.createElement('div');
    overlay.className = 'douyin-disclaimer-overlay';
    overlay.innerHTML = `
      <div class="douyin-disclaimer-panel">
        <div class="douyin-disclaimer-header"><div class="douyin-disclaimer-title">使用免责声明及用户协议</div></div>
        <div class="douyin-disclaimer-scroll-area">
          <div class="douyin-disclaimer-content">
            <p>欢迎使用 NoAIslop！本脚本是一款在浏览器本地运行的辅助工具，旨在识别带 AI 生成/合成声明的视频并帮助管理拉黑体验。使用前请仔细阅读以下条款：</p>
            <p><span class="highlight">一、功能说明与使用限制</span><br>
            1.1 本脚本通过调用抖音网页版现有接口实现用户拉黑/解除拉黑功能，所有操作均需您已登录抖音账号。<br>
            1.2 脚本提供的 AIGC 自动跳过/拉黑、评论区一键拉黑等功能仅供个人合理使用，不得用于任何违法违规目的。<br>
            1.3 抖音平台可能随时调整前端结构或接口策略，这可能导致脚本部分或全部功能暂时或永久失效。</p>
            <p><span class="highlight">二、风险提示与责任承担</span><br>
            2.1 <strong>账号风控风险：</strong>频繁自动拉黑操作可能导致您的抖音账号触发平台风控（包括但不限于操作频率限制、功能暂封等）。<br>
            2.2 <strong>数据安全风险：</strong>尽管本脚本仅在本地运行，但仍无法阻止其他第三方脚本获取页面数据，请勿安装来源不明的恶意扩展。<br>
            2.3 <strong>责任承担：</strong>使用本脚本产生的一切操作及后果由使用者自行承担。因使用本脚本导致的账号异常、误拉黑、数据丢失或其他损失，作者及上游贡献者均不承担任何法律责任。</p>
            <p><span class="highlight">三、隐私保护与数据安全</span><br>
            3.1 <span class="safe">本脚本完全在您的浏览器本地运行，不会向任何第三方服务器收集、存储或传输您的账号密码、Cookie、Token 或浏览记录。</span><br>
            3.2 脚本产生的设置和拉黑记录仅保存在您的浏览器本地存储中。</p>
            <p><span class="highlight">四、知识产权与协议</span><br>
            4.1 本脚本基于 <a href="https://github.com/Lun-OS/Tampermonkey-Douyin_BlockPlus" target="_blank" style="color:#fe2c55;">Lun-OS/Tampermonkey-Douyin_BlockPlus</a> 改写，上游原始部分版权归作者 Lun. 所有并继续适用 MIT 协议。<br>
            4.2 本仓库新增与修改部分适用 MITNC-1.0 协议（SPDX: LicenseRef-MITNC-1.0），详见仓库 LICENSE 文件。<br>
            4.3 本脚本与抖音官方无关，不代表抖音官方立场。</p>
            <p><span class="highlight">五、使用建议</span><br>
            5.1 建议先在「仅跳过」模式下测试识别准确率，确认无误后再切换到「拉黑+跳过」。<br>
            5.2 抖音官方黑名单存在人数上限（通常为 5000 人），如遇接口报错脚本会自动降级回「仅跳过」。</p>
            <div class="douyin-disclaimer-warning"><strong>重要提示：</strong>本工具仅供个人学习交流与体验优化使用。请遵守抖音平台规则及相关法律法规，理性使用。</div>
          </div>
        </div>
        <div class="douyin-disclaimer-footer">
          <div class="douyin-disclaimer-footer-text">点击“同意并继续使用”即表示您已阅读并接受上述条款；如不同意，请点击“不同意”，脚本将不会启用任何功能。</div>
          <div class="douyin-disclaimer-buttons">
            <button class="douyin-disclaimer-btn douyin-disclaimer-btn-disagree" id="dy-aigc-disagree">不同意</button>
            <button class="douyin-disclaimer-btn douyin-disclaimer-btn-agree" id="dy-aigc-agree">同意并继续使用</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.querySelector('#dy-aigc-agree').addEventListener('click', () => {
      try { localStorage.setItem(DISCLAIMER_KEY, 'true'); } catch {}
      userAgreedDisclaimer = true;
      overlay.remove();
      startApp();
      showToast('已启用NoAIslop');
    });
    overlay.querySelector('#dy-aigc-disagree').addEventListener('click', () => {
      overlay.remove();
      userAgreedDisclaimer = false;
      showToast('您已拒绝免责声明，脚本未启用');
    });
    return false;
  }

  // ==================== 内存数据提取（React Fiber awemeInfo） ====================
  function findAwemeInfoInFiber(startEl, expectedAwemeId) {
    if (!startEl || typeof startEl !== 'object') return null;
    const fiberKey = Object.keys(startEl).find(
      (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
    );
    if (!fiberKey) return null;
    let node = startEl[fiberKey];
    for (let depth = 0; node && depth < 60; depth++) {
      try {
        const props = node.memoizedProps || node.pendingProps || {};
        if (props.awemeInfo && props.awemeInfo.awemeId) {
          if (!expectedAwemeId || String(props.awemeInfo.awemeId) === String(expectedAwemeId)) {
            return props.awemeInfo;
          }
        }
      } catch {}
      node = node.return;
    }
    return null;
  }

  function getAuthorInfoFromAwemeInfo(awemeInfo) {
    if (!awemeInfo) return null;
    const author = awemeInfo.authorInfo || {};
    const secUid = author.secUid || author.sec_uid || '';
    if (!secUid) return null;
    return {
      secUid,
      userId: author.uid || awemeInfo.authorUserId || '',
      nickname: author.nickname || awemeInfo.name || '',
      awemeId: awemeInfo.awemeId ? String(awemeInfo.awemeId) : '',
    };
  }

  function getAuthorInfoFallback(container) {
    if (!container) return null;
    const link = container.querySelector('a[href*="/user/MS4wLj"], a[href*="/user/"]');
    if (!link) return null;
    const href = link.getAttribute('href') || '';
    const m = href.match(/MS4wLj[A-Za-z0-9_-]+/) || href.match(/\/user\/([^?\s/]+)/);
    if (!m) return null;
    const nickEl = container.querySelector('[data-e2e="feed-video-nickname"], [data-e2e="video-info-username"]');
    return {
      secUid: m[0].startsWith('MS4wLj') ? m[0] : m[1],
      userId: '',
      nickname: (nickEl?.textContent || '').replace(/^@/, '').trim(),
      awemeId: '',
    };
  }

  function findActiveVideoContainer() {
    try {
      for (const video of document.querySelectorAll('video')) {
        if (!video.paused && video.currentTime > 0) {
          const rect = video.getBoundingClientRect();
          if (rect.height > 100 && rect.top >= -rect.height * 0.5 && rect.bottom <= window.innerHeight + rect.height * 0.5) {
            let cur = video.parentElement;
            for (let d = 0; cur && d < 10; d++) {
              if (cur.querySelector && cur.querySelector('[data-e2e="video-player-digg"]')) return cur;
              cur = cur.parentElement;
            }
          }
        }
      }
    } catch {}
    return null;
  }

  function getActiveCard() {
    if (isVideoDetailPage()) {
      return (
        document.querySelector('[data-e2e="detail-video-info"]') ||
        document.querySelector('[data-e2e="video-detail"]') ||
        document.querySelector('[data-e2e="player-container"]') ||
        null
      );
    }
    return document.querySelector('[data-e2e="feed-active-video"]') || findActiveVideoContainer() || null;
  }

  function getCardSnapshot(card) {
    const aweme = card ? findAwemeInfoInFiber(card, null) : null;
    const author = getAuthorInfoFromAwemeInfo(aweme) || getAuthorInfoFallback(card) || {};
    const awemeId = aweme?.awemeId ? String(aweme.awemeId) : (author.awemeId || '');
    const secUid = author.secUid || '';
    const key = awemeId || (secUid ? `u:${secUid}:${(card?.querySelector('video')?.currentSrc || '').slice(-24)}` : '');
    return { card, aweme, author, awemeId, secUid, key };
  }

  // ==================== 官方拉黑 API ====================
  function getBrowserVersion() {
    const ua = navigator.userAgent;
    const m = ua.match(/Edg\/(\d+)/) || ua.match(/OPR\/(\d+)/) || ua.match(/Chrome\/(\d+)/) || ua.match(/Firefox\/(\d+)/) || ua.match(/Version\/(\d+)/);
    return m ? `${m[1]}.0.0.0` : '147.0.0.0';
  }

  function getDeviceParams() {
    const ua = navigator.userAgent;
    let browserName = 'Chrome';
    if (ua.includes('Edg/')) browserName = 'Edge';
    else if (ua.includes('OPR/') || ua.includes('Opera')) browserName = 'Opera';
    else if (ua.includes('Chrome/')) browserName = 'Chrome';
    else if (ua.includes('Safari/')) browserName = 'Safari';
    else if (ua.includes('Firefox/')) browserName = 'Firefox';

    let osName = 'Windows';
    if (ua.includes('Mac OS') || ua.includes('Macintosh')) osName = 'Mac';
    else if (ua.includes('Linux') && !ua.includes('Android')) osName = 'Linux';

    let osVersion = '10';
    const wm = ua.match(/Windows NT (\d+\.\d+)/);
    if (wm) osVersion = parseFloat(wm[1]) > 10 ? '11' : '10';
    else {
      const mm = ua.match(/Mac OS X (\d+[._]\d+)/);
      if (mm) osVersion = mm[1].replace(/_/g, '.');
    }

    const bv = getBrowserVersion();
    return {
      device_platform: 'webapp', aid: '6383', channel: 'channel_pc_web', pc_client_type: '1',
      pc_libra_divert: osName, update_version_code: '170400', support_h265: '1', support_dash: '1',
      version_code: '170400', version_name: '17.4.0', cookie_enabled: String(navigator.cookieEnabled),
      screen_width: String(window.screen.width), screen_height: String(window.screen.height),
      browser_language: navigator.language || 'zh-CN', browser_platform: navigator.platform || 'Win32',
      browser_name: browserName, browser_version: bv, browser_online: String(navigator.onLine),
      engine_name: 'Blink', engine_version: bv, os_name: osName, os_version: osVersion,
      cpu_core_num: String(navigator.hardwareConcurrency || 4),
      device_memory: String(Math.ceil(navigator.deviceMemory || 4)), platform: 'PC',
      downlink: String((navigator.connection && navigator.connection.downlink) || 10),
      effective_type: (navigator.connection && navigator.connection.effectiveType) || '4g',
      round_trip_time: String((navigator.connection && navigator.connection.rtt) || 0),
    };
  }

  function generateMsToken() {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let token = '';
    for (let i = 0; i < 107; i++) token += chars.charAt(Math.floor(Math.random() * chars.length));
    return token;
  }

  function readCookies() {
    const map = {};
    for (const part of document.cookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) map[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
    }
    return map;
  }

  function tryPageSignUrl(secUid, blockType) {
    try {
      const base = `/aweme/v1/web/user/block/?sec_user_id=${secUid}&block_type=${blockType}&source=0`;
      if (win._byted_acrawler && typeof win._byted_acrawler.signUrl === 'function') return win._byted_acrawler.signUrl(base) || null;
      if (win._byted_acrawler && typeof win._byted_acrawler.sign === 'function') {
        const s = win._byted_acrawler.sign(base);
        if (s) return `${base}&_signature=${encodeURIComponent(s)}`;
      }
      if (win.byted_acrawler && typeof win.byted_acrawler.sign === 'function') {
        const s = win.byted_acrawler.sign(base);
        if (s) return `${base}&_signature=${encodeURIComponent(s)}`;
      }
    } catch {}
    return null;
  }

  function sendWithPageXHR(url, bodyStr) {
    return new Promise((resolve, reject) => {
      const xhr = new win.XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
      xhr.setRequestHeader('Accept', 'application/json, text/plain, */*');
      xhr.setRequestHeader('Accept-Language', navigator.language || 'zh-CN');
      xhr.onload = () => resolve({ status: xhr.status, responseText: xhr.responseText });
      xhr.onerror = () => reject(new Error('XHR failed'));
      xhr.send(bodyStr);
    });
  }

  function parseBlockResponse(text, isUnblock, silent) {
    if (!text) return { success: false, error: '空响应' };
    try {
      const data = JSON.parse(text);
      if (data.status_code === 0) {
        const expected = isUnblock ? 0 : 1;
        if (data.block_status === expected) {
          if (!silent) showToast(isUnblock ? '已解除拉黑' : '已拉黑该用户（同步 App）');
          return { success: true, isBlocked: data.block_status === 1 };
        }
        return { success: false, error: isUnblock ? '解除拉黑失败' : '拉黑状态未变更' };
      }
      const msg = data.status_msg || `错误码 ${data.status_code}`;
      if (!silent) showToast(msg);
      return { success: false, error: msg };
    } catch {
      return { success: false, error: '响应解析失败' };
    }
  }

  async function blockUser(secUid, isUnblock = false, silent = false) {
    const cookies = readCookies();
    const actualBlockType = isUnblock ? 0 : 1;
    const urlParams = new URLSearchParams(getDeviceParams());
    if (cookies.s_v_web_id) urlParams.append('webid', cookies.s_v_web_id);
    if (cookies.UIFID) urlParams.append('uifid', cookies.UIFID);
    urlParams.append('msToken', cookies.msToken || generateMsToken());
    if (cookies.s_v_web_id) {
      urlParams.append('verifyFp', cookies.s_v_web_id);
      urlParams.append('fp', cookies.s_v_web_id);
    }

    let url = `https://www-hj.douyin.com/aweme/v1/web/user/block/?${urlParams.toString()}`;
    const signed = tryPageSignUrl(secUid, isUnblock ? 1 : 0);
    if (signed) url = signed;

    const bodyStr = new URLSearchParams({
      block_type: String(actualBlockType),
      sec_user_id: secUid,
      source: '0',
    }).toString();

    try {
      const r = await sendWithPageXHR(url, bodyStr);
      if (r.status !== 403) return parseBlockResponse(r.responseText, isUnblock, silent);
    } catch {}

    try {
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': navigator.language || 'zh-CN',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: bodyStr,
      });
      if (res.status !== 403) return parseBlockResponse(await res.text(), isUnblock, silent);
    } catch {}

    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: 'POST',
        url,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': navigator.language || 'zh-CN',
          'X-Requested-With': 'XMLHttpRequest',
          Cookie: document.cookie,
        },
        data: bodyStr,
        withCredentials: true,
        timeout: 10000,
        onload: (resp) => {
          if (resp.status === 403) {
            if (!silent) showToast('请求被拒绝(403)，请确认已登录抖音');
            resolve({ success: false, error: '403 Forbidden' });
            return;
          }
          resolve(parseBlockResponse(resp.responseText, isUnblock, silent));
        },
        onerror: () => resolve({ success: false, error: '网络错误' }),
        ontimeout: () => resolve({ success: false, error: '请求超时' }),
      });
    });
  }

  // ==================== 评论区一键拉黑按钮 ====================
  const BLOCK_SVG = `<svg class="icon" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg"><path d="M671.9488 303.3088c0-112.9472-91.904-204.8512-204.8512-204.8512S262.2464 190.3104 262.2464 303.3088c0 72.6528 38.0928 136.6016 95.2832 172.9536-123.0336 44.8512-211.1488 163.072-211.1488 301.4144 0 14.1312 11.4688 25.8 25.8 25.8s25.8-11.4688 25.8-25.8c0-148.6336 120.9344-269.5168 269.5168-269.5168 112.9472 0 204.8512-91.904 204.8512-204.8512zM467.0976 456.96c-84.736 0-153.6512-68.9152-153.6512-153.6512s68.9152-153.6512 153.6512-153.6512 153.6512 68.9152 153.6512 153.6512-68.9152 153.6512-153.6512 153.6512zM706.5088 489.6768c-101.12 0-183.4496 82.2784-183.4496 183.4496 0 101.12 82.2784 183.4496 183.4496 183.4496 101.1712 0 183.4496-82.2784 183.4496-183.4496-0.0512-101.12-82.3296-183.4496-183.4496-183.4496z m-132.2496 183.4496c0-72.9088 59.3408-132.2496 132.2496-132.2496 27.904 0 53.8112 8.704 75.1616 23.552l-188.1088 177.3568c-12.2368-20.0192-19.3024-43.52-19.3024-68.6592z m132.2496 132.2496c-29.3376 0-56.4224-9.6256-78.3872-25.8048l189.2352-178.432a131.4304 131.4304 0 0 1 21.4016 71.9872c-0.0512 72.9088-59.3408 132.2496-132.2496 132.2496z" fill="#ffffff"></path></svg>`;

  function isValidCommentElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (el.classList && el.classList.contains('douyin-comment-block-btn')) return false;
    return el.querySelector('a[href*="/user/"], a[href*="MS4wLj"]') !== null && (el.textContent || '').trim().length > 0;
  }

  function getCommentAuthorInfo(commentItem) {
    const selectors = [
      'a[href*="/user/"]', 'a[href*="MS4wLj"]', '[data-e2e="comment-username"] a',
      '.comment-username a', '.comment-item-avatar a[href*="/user/"]',
      '[class*="avatar"] a[href*="/user/"]', 'a[class*="user"]', 'a[class*="author"]', 'a[class*="nickname"]',
    ];
    let authorLink = null;
    for (const sel of selectors) {
      try { authorLink = commentItem.querySelector(sel); } catch {}
      if (authorLink) break;
    }
    if (!authorLink) {
      let parent = commentItem.parentElement;
      for (let i = 0; i < 3 && parent && !authorLink; i++) {
        for (const sel of selectors) {
          try { authorLink = parent.querySelector(sel); } catch {}
          if (authorLink) break;
        }
        parent = parent.parentElement;
      }
    }
    if (!authorLink) {
      const ds = commentItem.getAttribute('data-sec-uid') || commentItem.getAttribute('data-user-sec-uid');
      if (ds && ds.includes('MS4wLj')) return { secUid: ds, nickname: '' };
      return null;
    }
    const href = authorLink.getAttribute('href') || '';
    const m = href.match(/(MS4wLj[A-Za-z0-9_-]+)/) || href.match(/\/user\/([^?\s/]+)/);
    if (!m) return null;
    const nickEl = authorLink.querySelector('span') || authorLink;
    return { secUid: m[1], nickname: ((nickEl.textContent || '').trim().split(/\s/)[0]) || '' };
  }

  function insertButtonToCommentItem(commentItem, blockBtn) {
    let actionBar = commentItem.querySelector('.comment-item-stats-container');
    if (!actionBar) {
      let cur = commentItem.querySelector('[data-e2e="comment-like"], [data-e2e="comment-dislike"]');
      for (let i = 0; i < 5 && cur; i++) {
        cur = cur.parentElement;
        if (!cur) break;
        const hasShare = cur.querySelector('[data-e2e="comment-share"]') || cur.textContent.includes('分享');
        const hasMore = cur.querySelector('[data-e2e="comment-more"]');
        if ((hasShare || hasMore) && cur.children.length >= 3) { actionBar = cur; break; }
      }
    }
    if (actionBar) {
      let dislikeBtn = actionBar.querySelector('[data-e2e="comment-dislike"]');
      if (!dislikeBtn) {
        const pair = actionBar.querySelector('.I26W2ERo, .L2ptqwYp') || actionBar.firstElementChild;
        const ps = pair ? pair.querySelectorAll('p') : [];
        if (ps.length >= 2) dislikeBtn = ps[1];
      }
      if (dislikeBtn && dislikeBtn.parentElement) {
        dislikeBtn.parentElement.insertBefore(blockBtn, dislikeBtn.nextSibling);
        return true;
      }
      const likeBtn = actionBar.querySelector('[data-e2e="comment-like"]');
      if (likeBtn && likeBtn.parentElement) {
        likeBtn.parentElement.insertBefore(blockBtn, likeBtn.nextSibling);
        return true;
      }
    }
    const globalDislike = commentItem.querySelector('[data-e2e="comment-dislike"]');
    if (globalDislike && globalDislike.parentElement) {
      globalDislike.parentElement.insertBefore(blockBtn, globalDislike.nextSibling);
      return true;
    }
    const pair = commentItem.querySelector('.I26W2ERo, .L2ptqwYp');
    if (pair) {
      const ps = pair.querySelectorAll('p');
      if (ps.length >= 2) pair.insertBefore(blockBtn, ps[1].nextSibling);
      else pair.appendChild(blockBtn);
      return true;
    }
    commentItem.appendChild(blockBtn);
    return true;
  }

  function createCommentBlockButton(authorInfo) {
    const btn = document.createElement('div');
    btn.className = 'douyin-comment-block-btn';
    const isBlocked = state.blockedSecUids.has(authorInfo.secUid);
    btn.dataset.blocked = isBlocked ? 'true' : 'false';
    if (isBlocked) btn.classList.add('blocked');
    btn.title = isBlocked ? '点击解除拉黑' : '拉黑用户';
    btn.innerHTML = `<div class="block-icon">${BLOCK_SVG}</div>`;

    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.style.pointerEvents = 'none';
      const currentlyBlocked = btn.dataset.blocked === 'true';
      const res = await blockUser(authorInfo.secUid, currentlyBlocked, false);
      if (res && res.success) {
        if (res.isBlocked) {
          btn.dataset.blocked = 'true';
          btn.classList.add('blocked');
          btn.title = '点击解除拉黑';
          state.blockedSecUids.add(authorInfo.secUid);
          recordBlock(authorInfo.secUid, authorInfo.nickname, 'comment');
        } else {
          btn.dataset.blocked = 'false';
          btn.classList.remove('blocked');
          btn.title = '拉黑用户';
          state.blockedSecUids.delete(authorInfo.secUid);
          removeBlockRecord(authorInfo.secUid);
        }
        updateUI();
      }
      setTimeout(() => { btn.style.pointerEvents = 'auto'; }, 800);
    });
    return btn;
  }

  function insertButtonForComment(commentItem) {
    if (!isValidCommentElement(commentItem) || commentItem.querySelector('.douyin-comment-block-btn')) return false;
    const info = getCommentAuthorInfo(commentItem);
    if (!info || !info.secUid) return false;
    return insertButtonToCommentItem(commentItem, createCommentBlockButton(info));
  }

  function insertButtonsForComments() {
    for (const sel of ['[data-e2e="comment-item"]', '[data-e2e="comment-list"] [data-e2e="comment-item"]', '.comment-mainContent', '.comment-item']) {
      let items;
      try { items = document.querySelectorAll(sel); } catch { continue; }
      if (items.length > 0) { items.forEach((it) => insertButtonForComment(it)); return; }
    }
  }

  function observeComments() {
    let timer = null;
    const pending = new Set();
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          if (node.getAttribute && node.getAttribute('data-e2e') === 'comment-item') pending.add(node);
          else if (node.querySelectorAll) node.querySelectorAll('[data-e2e="comment-item"]').forEach((it) => pending.add(it));
        }
      }
      if (pending.size === 0 || timer) return;
      timer = setTimeout(() => {
        timer = null;
        pending.forEach((it) => insertButtonForComment(it));
        pending.clear();
      }, 120);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // ==================== 无感跳过 / 不感兴趣 ====================
  function simulateDomClick(el) {
    if (!el) return false;
    try {
      const rect = el.getBoundingClientRect();
      const base = { bubbles: true, cancelable: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
      ['pointerover', 'pointerenter', 'pointerdown', 'pointerup', 'pointerleave'].forEach((t) => {
        try { el.dispatchEvent(new PointerEvent(t, { ...base, pointerId: 1, isPrimary: true, pointerType: 'mouse' })); } catch {}
      });
      ['mouseover', 'mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new MouseEvent(t, base)));
      return true;
    } catch {
      try { el.click(); } catch {}
      return false;
    }
  }

  function findDislikeHandler(cardRoot) {
    try {
      const scope = cardRoot && cardRoot.querySelector ? cardRoot : document;
      const more = scope.querySelector('[data-e2e="video-play-more"]') || document.querySelector('[data-e2e="feed-active-video"] [data-e2e="video-play-more"]');
      if (!more) return null;
      const key = Object.keys(more).find((k) => k.startsWith('__reactFiber$'));
      if (!key) return null;
      let fiber = more[key];
      for (let i = 0; i < 16 && fiber; i++) {
        if (fiber.memoizedProps && typeof fiber.memoizedProps.onDislike === 'function') return fiber.memoizedProps.onDislike;
        fiber = fiber.return;
      }
    } catch {}
    return null;
  }

  function triggerDislike(cardRoot) {
    const handler = findDislikeHandler(cardRoot);
    if (handler) { try { handler(); return true; } catch {} }
    const item = document.querySelector('[data-e2e="video-player-no-like"]');
    if (item) { simulateDomClick(item); return true; }
    const rOpts = { key: 'r', code: 'KeyR', keyCode: 82, which: 82, bubbles: true, cancelable: true };
    document.dispatchEvent(new KeyboardEvent('keydown', rOpts));
    window.dispatchEvent(new KeyboardEvent('keydown', rOpts));
    return true;
  }

  function swipeNextFallback(oldKey) {
    if (isVideoDetailPage() || isInInputMode()) return;
    setTimeout(() => {
      const cur = getCardSnapshot(getActiveCard());
      if (oldKey && cur.key === oldKey) {
        const opts = { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40, bubbles: true, cancelable: true };
        document.dispatchEvent(new KeyboardEvent('keydown', opts));
        window.dispatchEvent(new KeyboardEvent('keydown', opts));
      }
    }, 750);
  }

  // ==================== AIGC 检测引擎 ====================
  const AI_PATTERNS = [
    /(?:作者声明[：:]?\s*)?(?:内容|画面|视频|作品|本片)?(?:由|含|包含)\s*(?:AI|人工智能)(?:技术)?(?:生成|合成)/i,
    /(?:平台提示[：:]?\s*)?疑似(?:使用|包含|为)?\s*(?:AI|人工智能)(?:技术)?(?:生成|合成)/i,
    /^作品含\s*(?:AI|人工智能).{0,6}(?:生成|合成)内容/i,
    /^(?:作者声明[：:]?\s*)?(?:AI|人工智能)(?:技术)?(?:生成|合成)$/i,
  ];

  function detectFromAwemeInfo(aweme) {
    if (!aweme || typeof aweme !== 'object') return null;
    const aigc = aweme.aigcInfo || aweme.aigc_info;
    if (aigc && typeof aigc === 'object') {
      const lt = Number(aigc.aigcLabelType ?? aigc.aigc_label_type ?? 0);
      if (lt > 0) return `fiber:aigcLabelType=${lt}`;
      if (aigc.createdByAi === true || aigc.created_by_ai === true) return 'fiber:createdByAi=true';
    }
    for (const [name, obj] of [
      ['riskInfos', aweme.riskInfos || aweme.risk_infos],
      ['labelTopText', aweme.labelTopText || aweme.label_top_text],
      ['commonLabelList', aweme.commonLabelList || aweme.common_label_list],
      ['declaration', aweme.declaration || aweme.authorDeclaration],
    ]) {
      if (!obj) continue;
      try {
        if (/(?:AI|人工智能).{0,8}(?:生成|合成)/i.test(typeof obj === 'string' ? obj : JSON.stringify(obj))) return `fiber:${name}`;
      } catch {}
    }
    return null;
  }

  function detectFromDOM(container) {
    if (!container) return null;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const txt = (node.nodeValue || '').trim().replace(/\s+/g, '');
      if (txt.length < 4 || txt.length > 60) continue;
      const el = node.parentElement;
      if (!el || el.closest('textarea,input,[contenteditable="true"],[data-e2e*="comment"],.comment-item,.comment-list,[data-e2e="video-desc"],a[href*="/search/"],a[href*="/hashtag/"],a[href*="/user/"],#dy-aigc-shield-panel')) continue;
      if (/^(?:AI|人工智能)(?:生成|合成)$/i.test(txt) && txt.length > 16) continue;
      if (AI_PATTERNS.some((re) => re.test(txt))) return `dom:${txt}`;
    }
    return null;
  }

  // ==================== 配置、记录、撤回与右下角面板 ====================
  const CFG_KEY = 'dy_aigc_shield_cfg_v1';
  const LOG_KEY = 'dy_aigc_shield_log_v1';

  const cfg = Object.assign(
    { mode: 'skip', cooldownMs: 3500, sessionCap: 20, delayMs: 450, collapsed: false },
    (() => { try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch { return {}; } })()
  );
  const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {} };

  let blockLog = [];
  try {
    const raw = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    if (Array.isArray(raw)) blockLog = raw;
  } catch {}
  const saveLog = () => { try { localStorage.setItem(LOG_KEY, JSON.stringify(blockLog)); } catch {} };

  const state = {
    skipped: 0,
    autoBlocked: 0,
    lastBlockAt: 0,
    handledKeys: new Set(),
    whitelistKeys: new Set(),          // 已撤回的视频 key / awemeId，防再次自动跳过
    skipAutoBlockAuthors: new Set(),   // 已撤回的作者 secUid，本页不再自动重拉黑
    undoStack: [],                     // 最近 10 条可撤回操作
    blockedSecUids: new Set(blockLog.map((x) => x.secUid).filter(Boolean)),
    pendingKey: '',
    undoBusy: false,
  };

  function pushUndo(item) {
    state.undoStack.push(item);
    if (state.undoStack.length > 10) state.undoStack.shift();
  }

  function recordBlock(secUid, nickname, reason) {
    if (blockLog.some((x) => x.secUid === secUid)) return;
    blockLog.unshift({
      secUid,
      nickname: nickname || '',
      reason,
      profileUrl: `https://www.douyin.com/user/${secUid}`,
      time: new Date().toISOString().slice(0, 19).replace('T', ' '),
    });
    if (blockLog.length > 5000) blockLog.length = 5000;
    saveLog();
  }

  function removeBlockRecord(secUid) {
    blockLog = blockLog.filter((x) => x.secUid !== secUid);
    saveLog();
  }

  let statusEl, statsEl, bodyEl, expBtn, undoBtn, undoLink, modeBtns = {};

  function renderMode() {
    Object.entries(modeBtns).forEach(([m, b]) => {
      const on = cfg.mode === m;
      b.style.background = on ? (m === 'block' ? '#fe2c55' : m === 'skip' ? '#2563eb' : '#555') : '#2c2c32';
      b.style.color = on ? '#fff' : '#bbb';
      b.style.fontWeight = on ? '600' : '400';
    });
  }

  function updateUI(msg, color = '#9fe870') {
    if (statsEl) statsEl.textContent = `跳过 ${state.skipped} | 自动拉黑 ${state.autoBlocked}/${cfg.sessionCap}`;
    if (expBtn) expBtn.textContent = `导出记录(${blockLog.length})`;
    if (undoBtn) {
      const n = state.undoStack.length;
      undoBtn.textContent = n > 0 ? `撤回上一条(${n})` : '撤回上一条';
      undoBtn.disabled = n === 0 || state.undoBusy;
      undoBtn.style.opacity = undoBtn.disabled ? '0.5' : '1';
      undoBtn.style.cursor = undoBtn.disabled ? 'not-allowed' : 'pointer';
    }
    if (statusEl && msg) {
      statusEl.textContent = msg;
      statusEl.style.color = color;
    }
  }

  function setUndoVideoLink(awemeId, nickname) {
    if (!undoLink) return;
    if (awemeId && /^\d+$/.test(awemeId)) {
      undoLink.href = `https://www.douyin.com/video/${encodeURIComponent(awemeId)}`;
      undoLink.textContent = `打开刚才被跳过的视频${nickname ? `（${nickname}）` : ''}`;
      undoLink.style.display = 'block';
    } else {
      undoLink.style.display = 'none';
    }
  }

  async function manualBlockCurrent() {
    const snap = getCardSnapshot(getActiveCard());
    if (!snap.secUid) {
      showToast('未识别到当前作者');
      updateUI('未识别到当前视频作者', '#ff6b6b');
      return;
    }
    const res = await blockUser(snap.secUid, false, false);
    if (res && res.success) {
      state.blockedSecUids.add(snap.secUid);
      state.skipAutoBlockAuthors.delete(snap.secUid);
      recordBlock(snap.secUid, snap.author?.nickname || '', 'manual');
      const didSkip = !isVideoDetailPage();
      if (didSkip) {
        triggerDislike(snap.card);
        swipeNextFallback(snap.key);
      }
      pushUndo({
        key: snap.key,
        awemeId: snap.awemeId,
        secUid: snap.secUid,
        nickname: snap.author?.nickname || '',
        didBlock: true,
        didAutoBlockCount: false,
        didSkip,
      });
      setUndoVideoLink('');
      updateUI(`已手动拉黑 ${snap.author?.nickname || '当前作者'}`, '#ff9aa2');
    } else {
      updateUI(`手动拉黑失败：${res?.error || '未知错误'}`, '#ff6b6b');
    }
  }

  async function undoLastAction() {
    if (state.undoBusy || state.undoStack.length === 0) return;
    state.undoBusy = true;
    const item = state.undoStack.pop();
    updateUI('正在撤回上一条...', '#ddd');

    try {
      if (item.key) state.whitelistKeys.add(item.key);
      if (item.awemeId) state.whitelistKeys.add(item.awemeId);
      if (item.secUid) state.skipAutoBlockAuthors.add(item.secUid);

      let unblockNote = '';
      if (item.didBlock && item.secUid) {
        const res = await blockUser(item.secUid, true, true);
        if (res && res.success) {
          state.blockedSecUids.delete(item.secUid);
          removeBlockRecord(item.secUid);
          if (item.didAutoBlockCount && state.autoBlocked > 0) state.autoBlocked -= 1;
          unblockNote = '已解除拉黑';
        } else {
          unblockNote = `解除拉黑失败(${res?.error || '未知'})`;
        }
      }

      if (item.didSkip && state.skipped > 0) state.skipped -= 1;

      const beforeKey = getCardSnapshot(getActiveCard()).key;
      if (item.didSkip && !isVideoDetailPage() && !isInInputMode()) {
        const opts = { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, which: 38, bubbles: true, cancelable: true };
        document.dispatchEvent(new KeyboardEvent('keydown', opts));
        window.dispatchEvent(new KeyboardEvent('keydown', opts));
      }

      setUndoVideoLink(item.awemeId, item.nickname);
      const baseMsg = `已撤回${item.nickname ? `「${item.nickname}」` : ''}${unblockNote ? `｜${unblockNote}` : ''}`;
      showToast(unblockNote || '已撤回并加入本页白名单');
      updateUI(baseMsg, unblockNote.includes('失败') ? '#ffd166' : '#9fe870');

      if (item.didSkip && !isVideoDetailPage()) {
        setTimeout(() => {
          const afterKey = getCardSnapshot(getActiveCard()).key;
          if (afterKey === beforeKey && item.awemeId) {
            updateUI(`${baseMsg}（无法回滑，请点下方链接打开）`, '#ffd166');
          }
        }, 650);
      }
    } finally {
      state.undoBusy = false;
      updateUI();
    }
  }

  function mountPanel() {
    if (document.getElementById('dy-aigc-shield-panel') || !document.body) return;
    const box = document.createElement('div');
    box.id = 'dy-aigc-shield-panel';
    box.style.cssText = 'position:fixed;right:14px;bottom:90px;z-index:2147483640;width:224px;background:rgba(20,20,24,.92);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:8px 10px;font:12px/1.4 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.4);backdrop-filter:blur(8px)';
    ['click', 'mousedown', 'mouseup', 'pointerdown', 'keydown'].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation()));

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;cursor:pointer;font-weight:600';
    head.innerHTML = `<span>NoAIslop</span><span id="as-fold" style="font-size:11px;color:#aaa">${cfg.collapsed ? '展开' : '收起'}</span>`;

    bodyEl = document.createElement('div');
    bodyEl.style.cssText = `margin-top:6px;display:${cfg.collapsed ? 'none' : 'block'}`;

    const modeRow = document.createElement('div');
    modeRow.style.cssText = 'display:flex;gap:4px;margin-bottom:6px';
    [['skip', '仅跳过'], ['block', '拉黑+跳过'], ['off', '暂停']].forEach(([m, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'flex:1;padding:4px 2px;border:none;border-radius:5px;cursor:pointer;font-size:11px';
      b.onclick = () => { cfg.mode = m; saveCfg(); renderMode(); updateUI(`模式：${label}`, '#ddd'); };
      modeBtns[m] = b;
      modeRow.appendChild(b);
    });

    const manualBtn = document.createElement('button');
    manualBtn.textContent = '拉黑当前作者（同步 App）';
    manualBtn.style.cssText = 'width:100%;padding:5px;margin-bottom:6px;border:none;border-radius:5px;background:#fe2c55;color:#fff;font-weight:600;cursor:pointer;font-size:11px';
    manualBtn.onclick = manualBlockCurrent;

    statsEl = document.createElement('div');
    statsEl.style.cssText = 'font-size:11px;color:#ccc;margin-bottom:3px';

    statusEl = document.createElement('div');
    statusEl.style.cssText = 'font-size:11px;color:#9fe870;margin-bottom:4px;word-break:break-all';
    statusEl.textContent = '运行中...';

    undoLink = document.createElement('a');
    undoLink.target = '_blank';
    undoLink.rel = 'noopener noreferrer';
    undoLink.style.cssText = 'display:none;font-size:11px;color:#7dd3fc;text-decoration:underline;margin-bottom:6px;word-break:break-all';

    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;gap:4px';

    undoBtn = document.createElement('button');
    undoBtn.textContent = '撤回上一条';
    undoBtn.style.cssText = 'flex:1;padding:4px;border:1px solid #555;border-radius:5px;background:#26262b;color:#ffd166;cursor:pointer;font-size:11px';
    undoBtn.onclick = undoLastAction;

    expBtn = document.createElement('button');
    expBtn.textContent = `导出记录(${blockLog.length})`;
    expBtn.style.cssText = 'flex:1;padding:4px;border:1px solid #555;border-radius:5px;background:#26262b;color:#ddd;cursor:pointer;font-size:11px';
    expBtn.onclick = () => {
      const text = JSON.stringify(blockLog, null, 2);
      navigator.clipboard?.writeText(text).then(
        () => updateUI('已复制拉黑记录 JSON', '#9fe870'),
        () => prompt('复制以下记录：', text)
      );
    };

    foot.append(undoBtn, expBtn);
    bodyEl.append(modeRow, manualBtn, statsEl, statusEl, undoLink, foot);
    box.append(head, bodyEl);
    document.body.appendChild(box);

    head.onclick = () => {
      cfg.collapsed = !cfg.collapsed;
      saveCfg();
      bodyEl.style.display = cfg.collapsed ? 'none' : 'block';
      box.querySelector('#as-fold').textContent = cfg.collapsed ? '展开' : '收起';
    };

    renderMode();
    updateUI();
  }

  function tick() {
    if (!userAgreedDisclaimer) return;
    if (!document.getElementById('dy-aigc-shield-panel')) mountPanel();
    if (cfg.mode === 'off') return;

    const snap = getCardSnapshot(getActiveCard());
    if (!snap.card || !snap.key) return;
    if (state.whitelistKeys.has(snap.key) || (snap.awemeId && state.whitelistKeys.has(snap.awemeId))) return;
    if (state.handledKeys.has(snap.key) || state.pendingKey === snap.key) return;

    const reason = detectFromAwemeInfo(snap.aweme) || detectFromDOM(snap.card);
    if (!reason) return;

    state.pendingKey = snap.key;
    const targetKey = snap.key;
    const targetAwemeId = snap.awemeId;
    const targetSecUid = snap.secUid;
    const targetNick = snap.author?.nickname || '';

    setTimeout(async () => {
      state.pendingKey = '';
      if (cfg.mode === 'off') return;
      if (state.whitelistKeys.has(targetKey) || (targetAwemeId && state.whitelistKeys.has(targetAwemeId))) return;

      const nowSnap = getCardSnapshot(getActiveCard());
      if (!nowSnap.card || nowSnap.key !== targetKey) return;

      state.handledKeys.add(targetKey);
      if (state.handledKeys.size > 300) state.handledKeys.delete(state.handledKeys.values().next().value);

      const secUid = nowSnap.secUid || targetSecUid;
      const awemeId = nowSnap.awemeId || targetAwemeId;
      const nickname = nowSnap.author?.nickname || targetNick;
      let didBlock = false;

      const now = Date.now();
      const wantBlock = cfg.mode === 'block' && secUid && !state.blockedSecUids.has(secUid) && !state.skipAutoBlockAuthors.has(secUid);
      const canBlock = wantBlock && state.autoBlocked < cfg.sessionCap && now - state.lastBlockAt >= cfg.cooldownMs;

      if (canBlock) {
        state.lastBlockAt = now;
        const res = await blockUser(secUid, false, true);
        if (res && res.success) {
          didBlock = true;
          state.autoBlocked += 1;
          state.blockedSecUids.add(secUid);
          recordBlock(secUid, nickname, reason);
          showToast(`已拉黑 AI 号：${nickname || '未知作者'}`);
          if (state.autoBlocked >= cfg.sessionCap) {
            cfg.mode = 'skip';
            saveCfg();
            renderMode();
            showToast('已达本页自动拉黑上限，切回「仅跳过」');
          }
        } else {
          cfg.mode = 'skip';
          saveCfg();
          renderMode();
          updateUI(`拉黑失败已降级：${res?.error || '未知错误'}`, '#ff6b6b');
        }
      }

      const didSkip = !isVideoDetailPage();
      if (didSkip) {
        state.skipped += 1;
        try { triggerDislike(nowSnap.card); } catch {}
        swipeNextFallback(targetKey);
      }

      pushUndo({ key: targetKey, awemeId, secUid, nickname, didBlock, didAutoBlockCount: didBlock, didSkip });
      setUndoVideoLink('');
      updateUI(`${didBlock ? '已拉黑' : '已跳过'} ${nickname || ''}｜${reason}`.slice(0, 42), didBlock ? '#ff9aa2' : '#ffd166');
    }, cfg.delayMs);
  }

  // ==================== 启动 ====================
  function startApp() {
    if (appStarted) return;
    appStarted = true;
    mountPanel();
    insertButtonsForComments();
    observeComments();
    setInterval(tick, 500);
  }

  function startInitialization() {
    if (checkDisclaimerAgreed()) {
      userAgreedDisclaimer = true;
      startApp();
    } else {
      setTimeout(showDisclaimerDialog, 500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(startInitialization, 800));
  } else {
    setTimeout(startInitialization, 800);
  }
})();

// 微信气泡渲染扩展
// 放到 SillyTavern/public/extensions/wechat-bubbles/ 目录下

import { getContext } from '../../../extensions.js';

const EXT_NAME = 'wechat-bubbles';

// ── 获取当前卡片的角色名 ──────────────────────────────────────
function getCharacterName() {
  try {
    const ctx = getContext();
    return ctx.name2 || ctx.characters?.[ctx.characterId]?.name || null;
  } catch {
    return null;
  }
}

// ── 解析并渲染一个【微信界面】块 ──────────────────────────────
function renderWechatBlock(blockText, charName) {
  const lines = blockText.split('\n').map(l => l.trim()).filter(Boolean);
  let html = '<div class="wx-chat-wrap">';
  html += '<div class="wx-chat-header"><span class="wx-dots"><i></i><i></i><i></i></span></div>';
  html += '<div class="wx-chat-body">';

  for (const line of lines) {
    // 匹配 "名字：「内容」" 或 "名字："内容""
    const match = line.match(/^(.+?)[:：]\s*[「""](.+?)[」""]$/);
    if (!match) {
      // 不是消息行，当系统提示渲染（时间/状态等）
      html += `<div class="wx-sys-msg">${escHtml(line)}</div>`;
      continue;
    }
    const [, sender, content] = match;
    const isRight = charName && sender.trim() === charName.trim();
    const side = isRight ? 'right' : 'left';
    const initials = sender.trim().slice(-1); // 取最后一个字作头像

    html += `<div class="wx-msg-row wx-${side}">`;
    if (side === 'left') {
      html += `<div class="wx-avatar wx-avatar-left" title="${escHtml(sender)}">${escHtml(initials)}</div>`;
    }
    html += `<div class="wx-bubble-wrap">`;
    html += `<div class="wx-sender">${escHtml(sender)}</div>`;
    html += `<div class="wx-bubble wx-bubble-${side}">${escHtml(content)}</div>`;
    html += `</div>`;
    if (side === 'right') {
      html += `<div class="wx-avatar wx-avatar-right" title="${escHtml(sender)}">${escHtml(initials)}</div>`;
    }
    html += `</div>`;
  }

  html += '</div></div>';
  return html;
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── 处理单条消息 DOM ──────────────────────────────────────────
function processMessage(mesBlock) {
  // 防止重复处理
  if (mesBlock.dataset.wxProcessed) return;

  const mesText = mesBlock.querySelector('.mes_text');
  if (!mesText) return;

  const charName = getCharacterName();
  const html = mesText.innerHTML;

  // 匹配【微信界面】...到下一个【或结尾
  // 支持多个块
  const replaced = html.replace(
    /【微信界面】\s*\n?([\s\S]*?)(?=【|$)/g,
    (_, body) => renderWechatBlock(body.trim(), charName)
  );

  if (replaced !== html) {
    mesText.innerHTML = replaced;
    mesBlock.dataset.wxProcessed = '1';
  }
}

// ── 扫描所有消息 ─────────────────────────────────────────────
function processAllMessages() {
  document.querySelectorAll('.mes[is_user="false"]').forEach(processMessage);
}

// ── 主题切换按钮 ─────────────────────────────────────────────
function injectThemeToggle() {
  if (document.getElementById('wx-theme-toggle')) return;
  const btn = document.createElement('button');
  btn.id = 'wx-theme-toggle';
  btn.title = '切换气泡主题（日/夜）';
  btn.textContent = '🌸';
  btn.style.cssText = `
    position: fixed; bottom: 80px; right: 16px;
    z-index: 9999; width: 36px; height: 36px;
    border-radius: 50%; border: none; cursor: pointer;
    font-size: 16px; background: var(--wx-accent);
    box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    transition: transform 0.2s;
  `;
  btn.onclick = () => {
    const isDark = document.body.dataset.wxTheme === 'dark';
    document.body.dataset.wxTheme = isDark ? '' : 'dark';
    btn.textContent = isDark ? '🌸' : '🌙';
    localStorage.setItem('wx_bubble_theme', isDark ? '' : 'dark');
  };
  document.body.appendChild(btn);

  // 恢复上次主题
  const saved = localStorage.getItem('wx_bubble_theme');
  if (saved === 'dark') {
    document.body.dataset.wxTheme = 'dark';
    btn.textContent = '🌙';
  }
}

// ── 监听新消息 ───────────────────────────────────────────────
function observeMessages() {
  const chat = document.getElementById('chat');
  if (!chat) return;
  const ob = new MutationObserver(() => processAllMessages());
  ob.observe(chat, { childList: true, subtree: true });
}

// ── 初始化 ────────────────────────────────────────────────────
jQuery(async () => {
  console.log('[微信气泡] 扩展加载');
  injectThemeToggle();
  observeMessages();
  // 处理已有消息
  setTimeout(processAllMessages, 500);
});

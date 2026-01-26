/**
 * Node Ultimate - Loon
 * 针对 code#node-code-content 的精准解析版本
 */

const args =
  typeof $argument !== 'undefined' && $argument
    ? $argument
    : {};

const URLS = (args.urls || '')
  .split('|')
  .map(u => u.trim())
  .filter(Boolean);

const isTest = args.test === 'true';

function notify(title, sub, body) {
  $notification.post(title, sub, body);
}

function fetch(url) {
  return new Promise((resolve, reject) => {
    $httpClient.get(url, (err, resp, body) => {
      if (err) reject(err);
      else resolve(body || '');
    });
  });
}

// Base64 尝试解码
function tryBase64(str) {
  try {
    const d = atob(str.trim());
    if (d.includes('://')) return d;
  } catch (_) {}
  return null;
}

// 核心解析函数
function parseNodes(html) {
  let nodes = [];

  // 1️⃣ 精准提取 code#node-code-content
  const codeMatch = html.match(
    /<code[^>]*id=["']node-code-content["'][^>]*>([\s\S]*?)<\/code>/i
  );
  if (!codeMatch) return [];

  let content = codeMatch[1];

  // 2️⃣ HTML 实体 + URL 解码
  content = content
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

  try {
    content = decodeURIComponent(content);
  } catch (_) {}

  // 3️⃣ 直接协议
  nodes.push(
    ...(content.match(
      /(ss|trojan|vless|vmess):\/\/[^\s"'<>]+/gi
    ) || [])
  );

  // 4️⃣ Base64 再解码
  const base64Blocks =
    content.match(/[A-Za-z0-9+/=]{80,}/g) || [];

  for (const b of base64Blocks) {
    const decoded = tryBase64(b);
    if (decoded) {
      nodes.push(
        ...(decoded.match(
          /(ss|trojan|vless|vmess):\/\/[^\s"'<>]+/gi
        ) || [])
      );
    }
  }

  return Array.from(new Set(nodes));
}

/* ========== 主流程 ========== */

(async () => {
  try {
    let allNodes = [];

    for (const url of URLS) {
      const html = await fetch(url);
      const nodes = parseNodes(html);
      allNodes.push(...nodes);
    }

    allNodes = Array.from(new Set(allNodes));

    if (allNodes.length === 0) {
      notify(
        '⚠️ 未解析到节点',
        '已定位 code#node-code-content',
        '请确认页面内容未变更'
      );
      $done();
      return;
    }

    notify(
      isTest ? '🧪 测试成功' : '📦 节点抓取完成',
      `共 ${allNodes.length} 个节点`,
      allNodes.join('\n')
    );
  } catch (e) {
    notify(
      '❌ 脚本异常',
      '解析失败',
      String(e)
    );
  } finally {
    $done();
  }
})();
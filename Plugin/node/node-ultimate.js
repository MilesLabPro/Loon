/**
 * Node Ultimate for Loon
 * 强化节点抓取版（适配博客 / 搬运站）
 */

const args =
  typeof $argument !== 'undefined' && $argument
    ? $argument
    : {};

const isTest = args.test === 'true';
const enable = args.enable !== 'false';

const URLS = (args.urls || '')
  .split('|')
  .map(u => u.trim())
  .filter(Boolean);

/* ========== 工具函数 ========== */

// HTML 实体解码（关键）
function htmlDecode(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) =>
      String.fromCharCode(parseInt(h, 16))
    )
    .replace(/&#([0-9]+);/g, (_, d) =>
      String.fromCharCode(parseInt(d, 10))
    );
}

function notify(title, sub, body) {
  $notification.post(title, sub, body);
}

function fetchURL(url) {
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
    const decoded = atob(str.trim());
    if (decoded.includes('://')) return decoded;
  } catch (_) {}
  return null;
}

// 提取所有可能的节点
function extractNodes(raw) {
  const text = htmlDecode(raw);
  let result = [];

  // 1️⃣ 直接协议匹配（强化）
  const direct =
    text.match(
      /(ss|trojan|vless|vmess):\/\/[^\s"'<>]+/gi
    ) || [];
  result.push(...direct);

  // 2️⃣ Markdown / code block 内 base64
  const base64Blocks =
    text.match(
      /[A-Za-z0-9+/=]{100,}/g
    ) || [];

  for (const b of base64Blocks) {
    const decoded = tryBase64(b);
    if (decoded) {
      const nodes =
        decoded.match(
          /(ss|trojan|vless|vmess):\/\/[^\s"'<>]+/gi
        ) || [];
      result.push(...nodes);
    }
  }

  return Array.from(new Set(result));
}

/* ========== 主逻辑 ========== */

(async () => {
  try {
    if (!enable && !isTest) {
      $done();
      return;
    }

    let allNodes = [];

    for (const url of URLS) {
      try {
        const body = await fetchURL(url);
        const nodes = extractNodes(body);
        allNodes.push(...nodes);
      } catch (_) {}
    }

    allNodes = Array.from(new Set(allNodes));

    if (allNodes.length === 0) {
      notify(
        '⚠️ 未抓取到节点',
        '已解析页面，但未发现可识别协议',
        '建议确认页面是否为订阅 / 节点展示页'
      );
      $done();
      return;
    }

    notify(
      isTest ? '🧪 测试：节点抓取成功' : '📦 节点完整输出',
      `共 ${allNodes.length} 个节点（可复制）`,
      allNodes.join('\n')
    );
  } catch (err) {
    notify(
      '❌ 脚本异常',
      '节点抓取失败',
      String(err)
    );
  } finally {
    $done();
  }
})();
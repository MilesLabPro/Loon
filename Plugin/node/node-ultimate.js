/**
 * Node Ultimate for Loon
 * 输出全部节点信息（用于复制导入）
 * Author: Leslie
 */

/* ========= 0. 安全初始化 ========= */

const args =
  typeof $argument !== 'undefined' && $argument
    ? $argument
    : {};

/* ========= 1. 参数 ========= */

const isTest = args.test === 'true';
const enable = args.enable !== 'false';

const URLS = (args.urls || '')
  .split('|')
  .map(u => u.trim())
  .filter(Boolean);

const STORE_KEY = 'node_ultimate_all_nodes';

/* ========= 2. 工具函数 ========= */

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

function extractAllNodes(text) {
  const ss = text.match(/ss:\/\/[^\s"'<>]+/gi) || [];
  const trojan =
    text.match(/trojan:\/\/[^\s"'<>]+/gi) || [];
  const vless =
    text.match(/vless:\/\/[^\s"'<>]+/gi) || [];

  return [...ss, ...trojan, ...vless];
}

function uniq(arr) {
  return Array.from(new Set(arr));
}

/* ========= 3. 主逻辑 ========= */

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
        const nodes = extractAllNodes(body);
        allNodes.push(...nodes);
      } catch (e) {
        // 忽略单 URL 失败
      }
    }

    allNodes = uniq(allNodes);

    // 缓存（方便下次对比 / 扩展）
    $persistentStore.write(
      JSON.stringify({
        time: Date.now(),
        nodes: allNodes,
      }),
      STORE_KEY
    );

    if (allNodes.length === 0) {
      notify(
        '⚠️ 未发现节点',
        '页面中未解析到任何 ss / trojan / vless',
        ''
      );
      $done();
      return;
    }

    /* ========= 4. 关键：完整输出 ========= */

    const output = allNodes.join('\n');

    notify(
      isTest ? '🧪 测试：节点完整输出' : '📦 节点完整列表',
      `共 ${allNodes.length} 个节点（长按复制）`,
      output
    );
  } catch (err) {
    notify(
      '❌ 插件异常',
      '节点输出失败',
      String(err)
    );
  } finally {
    $done();
  }
})();
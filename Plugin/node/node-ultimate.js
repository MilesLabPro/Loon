/**
 * Node Ultimate for Loon
 * 多 URL 节点监控 / 新增节点通知 / 测试模式
 * Author: Leslie
 */

/* =========================
   0. 参数安全初始化（关键）
   ========================= */

const args =
  typeof $argument !== 'undefined' && $argument
    ? $argument
    : {};

/* =========================
   1. 参数读取
   ========================= */

const isTest = args.test === 'true';
const enable = args.enable !== 'false';

const URLS = (args.urls || '')
  .split('|')
  .map(u => u.trim())
  .filter(Boolean);

const ONLY_NEW = args.only_new === 'true';
const TG = args.notify_tg || '';
const BARK = args.notify_bark || '';

const STORE_KEY = 'node_ultimate_cache';

/* =========================
   2. 工具函数
   ========================= */

function notify(title, sub, body) {
  $notification.post(title, sub, body);

  if (TG) {
    $httpClient.get(
      `${TG}&text=${encodeURIComponent(
        `${title}\n${sub}\n${body}`
      )}`
    );
  }

  if (BARK) {
    $httpClient.get(
      `${BARK}/${encodeURIComponent(title)}/${encodeURIComponent(
        sub + '\n' + body
      )}`
    );
  }
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return h.toString();
}

function extractNodes(text) {
  return {
    ss: (text.match(/ss:\/\//gi) || []).length,
    trojan: (text.match(/trojan:\/\//gi) || []).length,
    vless: (text.match(/vless:\/\//gi) || []).length,
  };
}

function fetchURL(url) {
  return new Promise((resolve, reject) => {
    $httpClient.get(url, (err, resp, body) => {
      if (err) reject(err);
      else resolve(body || '');
    });
  });
}

/* =========================
   3. 主逻辑
   ========================= */

(async () => {
  try {
    if (!enable && !isTest) {
      $done();
      return;
    }

    if (isTest) {
      notify(
        '🧪 插件测试模式',
        '脚本已开始执行',
        `监控 URL 数量：${URLS.length}`
      );
    }

    const cache = JSON.parse(
      $persistentStore.read(STORE_KEY) || '{}'
    );

    let totalNew = 0;
    let stat = { ss: 0, trojan: 0, vless: 0 };

    for (const url of URLS) {
      try {
        const body = await fetchURL(url);
        const h = hash(body);
        const nodes = extractNodes(body);

        stat.ss += nodes.ss;
        stat.trojan += nodes.trojan;
        stat.vless += nodes.vless;

        const old = cache[url];

        if (!old) {
          cache[url] = { hash: h, nodes };
          totalNew += nodes.ss + nodes.trojan + nodes.vless;
        } else if (old.hash !== h) {
          const oldCount =
            old.nodes.ss +
            old.nodes.trojan +
            old.nodes.vless;
          const newCount =
            nodes.ss + nodes.trojan + nodes.vless;

          const diff = Math.max(newCount - oldCount, 0);
          totalNew += diff;

          cache[url] = { hash: h, nodes };
        }
      } catch (e) {
        // 单 URL 失败不影响整体
      }
    }

    $persistentStore.write(
      JSON.stringify(cache),
      STORE_KEY
    );

    if (isTest || (!ONLY_NEW || totalNew > 0)) {
      notify(
        isTest ? '🧪 测试完成' : '🚀 节点监控通知',
        totalNew > 0
          ? `新增节点 ${totalNew} 个`
          : '未发现新增节点',
        `SS: ${stat.ss} | Trojan: ${stat.trojan} | VLESS: ${stat.vless}`
      );
    }
  } catch (err) {
    notify(
      '❌ 插件异常',
      '运行时错误',
      String(err)
    );
  } finally {
    $done();
  }
})();
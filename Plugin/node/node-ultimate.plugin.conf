/**
 * Node Ultimate for Loon
 * Author: Leslie
 */

const args = $argument || {};
const isTest = args.test === 'true';
const enable = args.enable === 'true';

const URLS = (args.urls || '').split('|').map(u => u.trim()).filter(Boolean);
const ONLY_NEW = args.only_new === 'true';
const TG = args.notify_tg || '';
const BARK = args.notify_bark || '';

const STORE_KEY = 'node_ultimate_cache';

function notify(title, sub, body) {
  $notification.post(title, sub, body);

  if (TG) {
    $httpClient.get(`${TG}&text=${encodeURIComponent(`${title}\n${sub}\n${body}`)}`);
  }
  if (BARK) {
    $httpClient.get(`${BARK}/${encodeURIComponent(title)}/${encodeURIComponent(sub + '\n' + body)}`);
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
  const result = {
    ss: (text.match(/ss:\/\//g) || []).length,
    trojan: (text.match(/trojan:\/\//g) || []).length,
    vless: (text.match(/vless:\/\//g) || []).length,
  };
  return result;
}

async function fetchURL(url) {
  return new Promise((resolve, reject) => {
    $httpClient.get(url, (err, resp, body) => {
      if (err) reject(err);
      else resolve(body || '');
    });
  });
}

(async () => {
  if (!enable && !isTest) {
    $done();
    return;
  }

  if (isTest) {
    notify(
      '🧪 插件测试成功',
      '脚本已正确运行',
      `URL 数量：${URLS.length}`
    );
  }

  const cache = JSON.parse($persistentStore.read(STORE_KEY) || '{}');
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
        const oldCount = old.nodes.ss + old.nodes.trojan + old.nodes.vless;
        const newCount = nodes.ss + nodes.trojan + nodes.vless;
        const diff = Math.max(newCount - oldCount, 0);

        totalNew += diff;
        cache[url] = { hash: h, nodes };
      }
    } catch (e) {}
  }

  $persistentStore.write(JSON.stringify(cache), STORE_KEY);

  if (isTest || (!ONLY_NEW || totalNew > 0)) {
    notify(
      isTest ? '🧪 测试结果' : '🚀 节点监控通知',
      totalNew > 0 ? `新增节点 ${totalNew} 个` : '无新增节点',
      `SS: ${stat.ss} | Trojan: ${stat.trojan} | VLESS: ${stat.vless}`
    );
  }

  $done();
})();
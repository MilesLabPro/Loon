/**
 * 网页节点终极插件
 * Author: Leslie
 * Argument 顺序必须与 plugin.conf 中 arg1 ~ arg12 完全一致
 */

/**
 * Loon Plugin Argument 规则：
 * {arg1},{arg2}... 会按顺序组成一个字符串传入 $argument
 * 例如：true,https://xxx,ss,trojan,true,...
 */
if (typeof $argument !== 'string') {
  $done();
  return;
}

const args = $argument.split(',');

/** ===== 参数映射（顺序极其重要） ===== */
const enable            = args[0] === 'true';                 // arg1
const urlsRaw           = args[1] || '';                       // arg2
const protocolsRaw      = args[2] || '';                       // arg3
const notifyOnlyNew     = args[3] === 'true';                  // arg4
const detectStructure   = args[4] === 'true';                  // arg5
const cronExpr          = args[5] || '';                       // arg6（JS 中不用）
const tgToken           = args[6] || '';                       // arg7
const tgChatId          = args[7] || '';                       // arg8
const barkUrl           = args[8] || '';                       // arg9
const cookie            = args[9] || '';                       // arg10
const basicUser         = args[10] || '';                      // arg11
const basicPass         = args[11] || '';                      // arg12

if (!enable) {
  $done();
  return;
}

/** ===== 基础数据 ===== */
const urls = urlsRaw.split('|').map(u => u.trim()).filter(Boolean);
const protocols = protocolsRaw.split(',').map(p => p.trim()).filter(Boolean);
const store = $persistentStore;

/** ===== 主流程 ===== */
(async () => {
  let allNodes = [];

  for (const url of urls) {
    const html = await fetchPage(url);
    if (!html) continue;

    /** 页面 Hash 变化检测 */
    const hash = simpleHash(html);
    const hashKey = `hash:${url}`;
    const oldHash = store.read(hashKey);

    if (detectStructure && oldHash && oldHash !== hash) {
      notify(
        '⚠️ 页面结构变化',
        url,
        'HTML 结构发生变化'
      );
    }
    store.write(hash, hashKey);

    /** 节点提取 */
    allNodes.push(...extractNodes(html));
  }

  /** 去重 */
  const uniqNodes = [...new Set(allNodes)];

  /** 新增判断 */
  const oldCount = Number(store.read('node_count') || 0);
  const newCount = uniqNodes.length;
  store.write(String(newCount), 'node_count');

  if (notifyOnlyNew && newCount <= oldCount) {
    $done();
    return;
  }

  /** 类型统计 */
  const stat = {};
  uniqNodes.forEach(n => {
    const type = n.split('://')[0];
    stat[type] = (stat[type] || 0) + 1;
  });

  const statText = Object.entries(stat)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

  notify(
    '🚀 节点更新',
    `新增 ${Math.max(newCount - oldCount, 0)} 个`,
    statText
  );

  $done();
})();

/** ===== 工具函数 ===== */

function extractNodes(html) {
  const result = [];
  protocols.forEach(proto => {
    const re = new RegExp(`${proto}://[^\\s"'<>]+`, 'g');
    const match = html.match(re);
    if (match) result.push(...match);
  });
  return result;
}

function simpleHash(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function fetchPage(url) {
  return new Promise(resolve => {
    const headers = {};
    if (cookie) headers['Cookie'] = cookie;
    if (basicUser && basicPass) {
      headers['Authorization'] =
        'Basic ' + Buffer.from(`${basicUser}:${basicPass}`).toString('base64');
    }

    $httpClient.get({ url, headers }, (err, resp, data) => {
      if (err || !data) resolve(null);
      else resolve(data);
    });
  });
}

function notify(title, subtitle, body) {
  /** Telegram */
  if (tgToken && tgChatId) {
    $httpClient.post(
      {
        url: `https://api.telegram.org/bot${tgToken}/sendMessage`,
        body: {
          chat_id: tgChatId,
          text: `${title}\n${subtitle}\n${body}`
        }
      },
      () => {}
    );
  }

  /** Bark */
  if (barkUrl) {
    $httpClient.get(
      `${barkUrl}/${encodeURIComponent(title + '\n' + body)}`,
      () => {}
    );
  }

  /** Loon 本地通知 */
  $notification.post(title, subtitle, body);
}
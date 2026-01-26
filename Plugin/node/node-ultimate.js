/**
 * 网页节点终极插件
 * Author: Leslie
 * 兼容 Loon Plugin Argument（arg1 ~ arg13）
 */

/* ================== 测试模式判断 ================== */
const isTestMode = ($argument === 'test');

/* ================== 参数解析 ================== */
let enable = true;
let urlsRaw = '';
let protocolsRaw = '';
let notifyOnlyNew = true;
let detectStructure = true;
let tgToken = '';
let tgChatId = '';
let barkUrl = '';
let cookie = '';
let basicUser = '';
let basicPass = '';

if (!isTestMode && typeof $argument === 'string') {
  const args = $argument.split(',');

  enable          = args[0] === 'true';   // arg1
  urlsRaw         = args[1] || '';         // arg2
  protocolsRaw    = args[2] || '';         // arg3
  notifyOnlyNew   = args[3] === 'true';    // arg4
  detectStructure = args[4] === 'true';    // arg5
  tgToken         = args[6] || '';         // arg7
  tgChatId        = args[7] || '';         // arg8
  barkUrl         = args[8] || '';         // arg9
  cookie          = args[9] || '';         // arg10
  basicUser       = args[10] || '';        // arg11
  basicPass       = args[11] || '';        // arg12
}

if (!enable && !isTestMode) {
  $done();
  return;
}

const urls = urlsRaw.split('|').map(v => v.trim()).filter(Boolean);
const protocols = protocolsRaw.split(',').map(v => v.trim()).filter(Boolean);
const store = $persistentStore;

/* ================== 主逻辑 ================== */
(async () => {

  if (isTestMode) {
    notify(
      '🧪 插件测试成功',
      '脚本已正常执行',
      '如果你看到这条通知，说明插件配置与运行环境正常'
    );
  }

  let allNodes = [];

  for (const url of urls) {
    const html = await fetchPage(url);
    if (!html) continue;

    const hash = hashText(html);
    const oldHash = store.read(`hash:${url}`);

    if (detectStructure && oldHash && oldHash !== hash) {
      notify('⚠️ 页面结构变化', url, 'HTML Hash 已变化');
    }
    store.write(hash, `hash:${url}`);

    allNodes.push(...extractNodes(html));
  }

  const uniq = [...new Set(allNodes)];
  const oldCount = Number(store.read('node_count') || 0);
  store.write(String(uniq.length), 'node_count');

  if (notifyOnlyNew && !isTestMode && uniq.length <= oldCount) {
    $done();
    return;
  }

  const stat = {};
  uniq.forEach(n => {
    const t = n.split('://')[0];
    stat[t] = (stat[t] || 0) + 1;
  });

  const statText = Object.entries(stat)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

  notify(
    isTestMode ? '🧪 测试完成' : '🚀 节点更新',
    isTestMode ? '插件运行正常' : `新增 ${Math.max(uniq.length - oldCount, 0)} 个节点`,
    statText
  );

  $done();
})();

/* ================== 工具函数 ================== */

function extractNodes(html) {
  let out = [];
  protocols.forEach(p => {
    const re = new RegExp(`${p}://[^\\s"'<>]+`, 'g');
    const m = html.match(re);
    if (m) out.push(...m);
  });
  return out;
}

function hashText(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) - h) + text.charCodeAt(i);
    h |= 0;
  }
  return String(h);
}

function fetchPage(url) {
  return new Promise(resolve => {
    const headers = {};
    if (cookie) headers['Cookie'] = cookie;
    if (basicUser && basicPass) {
      headers['Authorization'] =
        'Basic ' + Buffer.from(`${basicUser}:${basicPass}`).toString('base64');
    }
    $httpClient.get({ url, headers }, (err, _, data) => {
      resolve(err ? null : data);
    });
  });
}

function notify(title, sub, body) {
  if (tgToken && tgChatId) {
    $httpClient.post(
      {
        url: `https://api.telegram.org/bot${tgToken}/sendMessage`,
        body: { chat_id: tgChatId, text: `${title}\n${sub}\n${body}` }
      },
      () => {}
    );
  }

  if (barkUrl) {
    $httpClient.get(
      `${barkUrl}/${encodeURIComponent(title + '\n' + body)}`,
      () => {}
    );
  }

  $notification.post(title, sub, body);
}
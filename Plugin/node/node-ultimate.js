/**
 * Node Ultimate for Loon
 * Author: Leslie
 */

const $store = $persistentStore;
const $notify = (title, sub, body) => {
  if (tgToken && tgChat) sendTG(`${title}\n${body}`);
  if (bark) sendBark(`${title}\n${body}`);
  console.log(title, sub, body);
};

const settings = $environment.params;

if (settings.enable !== 'true') $done();

const urls = settings.urls.split('|');
const protocols = settings.protocols.split(',').map(v => v.trim());
const notifyOnlyNew = settings.notify_only_new === 'true';
const detectStructure = settings.detect_structure_change === 'true';

const tgToken = settings.tg_token;
const tgChat = settings.tg_chat_id;
const bark = settings.bark_url;

(async () => {
  let allNodes = [];

  for (const url of urls) {
    const html = await fetchPage(url);
    if (!html) continue;

    const hash = hashText(html);
    const hashKey = `hash:${url}`;
    const oldHash = $store.read(hashKey);

    if (detectStructure && oldHash && oldHash !== hash) {
      $notify('⚠️ 页面结构变化', url, 'HTML Hash 已变化');
    }
    $store.write(hash, hashKey);

    const nodes = extractNodes(html);
    allNodes.push(...nodes);
  }

  const uniqNodes = [...new Set(allNodes)];
  const oldCount = Number($store.read('node_count') || 0);
  const newCount = uniqNodes.length;
  $store.write(String(newCount), 'node_count');

  if (notifyOnlyNew && newCount <= oldCount) {
    $done();
    return;
  }

  const stat = {};
  uniqNodes.forEach(n => {
    const p = n.split('://')[0];
    stat[p] = (stat[p] || 0) + 1;
  });

  let statText = Object.entries(stat)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');

  $notify(
    '🚀 节点更新',
    `新增 ${newCount - oldCount} 个`,
    statText
  );

  if (settings.mode === 'export') {
    const sub = uniqNodes.join('\n');
    $store.write(sub, 'node_subscription');
  }

  $done();
})();

function extractNodes(html) {
  const result = [];
  protocols.forEach(p => {
    const re = new RegExp(`${p}://[^\\s"'<>]+`, 'g');
    const m = html.match(re);
    if (m) result.push(...m);
  });
  return result;
}

function hashText(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function fetchPage(url) {
  return new Promise(resolve => {
    const headers = {};
    if (settings.cookie) headers.Cookie = settings.cookie;
    if (settings.basic_user && settings.basic_pass) {
      headers.Authorization =
        'Basic ' +
        Buffer.from(
          `${settings.basic_user}:${settings.basic_pass}`
        ).toString('base64');
    }

    $httpClient.get({ url, headers }, (err, res, data) => {
      if (err) resolve(null);
      else resolve(data);
    });
  });
}

function sendTG(text) {
  $httpClient.post(
    {
      url: `https://api.telegram.org/bot${tgToken}/sendMessage`,
      body: {
        chat_id: tgChat,
        text,
      },
    },
    () => {}
  );
}

function sendBark(text) {
  $httpClient.get(`${bark}/${encodeURIComponent(text)}`, () => {});
}

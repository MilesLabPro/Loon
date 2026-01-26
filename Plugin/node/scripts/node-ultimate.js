/**
 * Loon Plugin Script
 * Ultimate Node Monitor / Export
 */

if ($setting.enable !== "true") $done();

const mode = $setting.mode || "monitor";
const urls = ($setting.urls || "").split("|").filter(Boolean);
const protocols = ($setting.protocols || "")
  .split(",")
  .map(s => s.trim());

const notifyOnlyNew = $setting.notify_only_new === "true";

// ===== Header 支持 =====
const headers = {};
if ($setting.auth_user && $setting.auth_pass) {
  headers["Authorization"] =
    "Basic " + btoa(`${$setting.auth_user}:${$setting.auth_pass}`);
}
if ($setting.cookie) headers["Cookie"] = $setting.cookie;

// ===== 通知 =====
const tgToken = $setting.tg_token;
const tgChatId = $setting.tg_chat_id;
const barkUrl = $setting.bark_url;

// ===== 协议正则 =====
const regexMap = {
  vmess: /vmess:\/\/[A-Za-z0-9+/=]+/g,
  ss: /ss:\/\/[A-Za-z0-9+/=:@\-_.]+/g,
  trojan: /trojan:\/\/[A-Za-z0-9\-_.:@?=&]+/g,
  vless: /vless:\/\/[A-Za-z0-9\-_.:@?=&]+/g
};

// ===== 简单 hash =====
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return String(h);
}

async function notify(title, body) {
  $notification.post(title, "", body);

  if (tgToken && tgChatId) {
    await http.post({
      url: `https://api.telegram.org/bot${tgToken}/sendMessage`,
      body: { chat_id: tgChatId, text: `${title}\n${body}` }
    });
  }

  if (barkUrl) {
    await http.get(
      `${barkUrl}/${encodeURIComponent(title)}/${encodeURIComponent(body)}`
    );
  }
}

(async () => {
  let stats = {};
  let totalNew = 0;
  let exportList = [];

  for (const url of urls) {
    try {
      const resp = await http.get({ url, headers });
      const html = resp.body || "";

      const htmlHash = hash(html);
      const oldHash = $persistentStore.read(`html_${url}`);
      if (oldHash === htmlHash && notifyOnlyNew) continue;
      $persistentStore.write(htmlHash, `html_${url}`);

      let found = [];

      for (const p of protocols) {
        const reg = regexMap[p];
        if (!reg) continue;
        const m = html.match(reg) || [];
        stats[p] = (stats[p] || 0) + m.length;
        found.push(...m);
      }

      const key = `nodes_${url}`;
      const old = JSON.parse($persistentStore.read(key) || "[]");
      const oldSet = new Set(old);

      const newOnes = found.filter(n => !oldSet.has(n));
      totalNew += newOnes.length;

      if (mode === "export") exportList.push(...found);

      $persistentStore.write(JSON.stringify(found), key);
    } catch (e) {
      // 单 URL 异常直接跳过
    }
  }

  if (mode === "export") {
    $persistentStore.write(
      "[Proxy]\n" + exportList.join("\n"),
      "loon_export_nodes"
    );
  }

  if (totalNew > 0 || !notifyOnlyNew) {
    const statText = Object.keys(stats)
      .map(k => `${k}: ${stats[k]}`)
      .join("\n");

    await notify(
      "节点更新提醒",
      `新增 ${totalNew} 条\n\n类型统计:\n${statText}`
    );
  }
})();
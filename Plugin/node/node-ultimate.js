/**
 * Node Ultimate - Loon 泛用版
 * 功能：解析网页中包含的节点链接（支持多协议/Base64解码/去重）
 * 支持：ss/trojan/vless/vmess 协议、自定义鉴权、多链接批量解析
 * 参数语法：urls=链接1|链接2&test=true&auth=Bearer xxx
 */

// 初始化参数
const args = typeof $argument !== 'undefined' && $argument 
  ? (() => {
      const params = {};
      $argument.split('&').forEach(item => {
        const [key, value] = item.split('=').map(decodeURIComponent);
        if (key) params[key] = value || '';
      });
      return params;
    })() 
  : {};

// 参数配置（泛用化定义）
const URLS = (args.urls || '').split('|').map(u => u.trim()).filter(Boolean); // 待解析链接列表
const isTest = args.test === 'true'; // 测试模式标记
const AUTH_HEADER = args.auth || ''; // 自定义鉴权头
const TIMEOUT = 10000; // 请求超时时间（毫秒）
const NODE_PROTOCOLS = ['ss', 'trojan', 'vless', 'vmess']; // 支持的节点协议

// 通用通知工具函数
function notify(title, subTitle = '', content = '') {
  if (typeof $notification !== 'undefined') {
    $notification.post(title, subTitle, content);
  } else {
    console.log(`[${title}] ${subTitle}\n${content}`);
  }
}

// 增强型HTTP请求函数（支持鉴权、超时）
function fetch(url) {
  return new Promise((resolve, reject) => {
    const requestConfig = {
      url: url,
      method: 'GET',
      timeout: TIMEOUT,
      headers: {}
    };

    // 添加自定义鉴权头
    if (AUTH_HEADER) {
      requestConfig.headers['Authorization'] = AUTH_HEADER;
    }

    $httpClient.get(requestConfig, (err, resp, body) => {
      if (err) return reject(new Error(`网络请求异常: ${err.message || '未知错误'}`));
      if (resp && [200, 206].includes(resp.statusCode)) {
        resolve(body || '');
      } else {
        reject(new Error(`请求失败，状态码: ${resp?.statusCode || '未知'}`));
      }
    });
  });
}

// Base64解码工具（兼容URL安全格式）
function tryBase64Decode(str) {
  try {
    const base64Str = str.trim().replace(/-/g, '+').replace(/_/g, '/');
    const paddedStr = base64Str.padEnd(base64Str.length + (4 - base64Str.length % 4) % 4, '=');
    const decoded = atob(paddedStr);
    // 仅返回包含节点协议的有效内容
    return NODE_PROTOCOLS.some(pro => decoded.includes(`${pro}://`)) ? decoded : null;
  } catch (_) {
    return null;
  }
}

// HTML实体通用解码
function htmlEntityDecode(str) {
  return str.replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&amp;/g, '&')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&nbsp;/g, ' ');
}

// 核心泛用解析函数（不依赖具体标签名称）
function parseNodes(htmlContent) {
  let nodeList = [];
  // 匹配代码块特征的正则（泛用匹配，不绑定具体ID）
  const codeBlockRegex = /<code[^>]*>([\s\S]*?)<\/code>/gi;
  const nodeProtocolRegex = new RegExp(`(${NODE_PROTOCOLS.join('|')}):\/\/[^\\s"'<>]+`, 'gi');

  // 1. 提取所有代码块内容
  let codeBlockMatch;
  while ((codeBlockMatch = codeBlockRegex.exec(htmlContent)) !== null) {
    if (!codeBlockMatch[1]) continue;

    // 2. 多层解码：HTML实体 + URL编码
    let rawContent = htmlEntityDecode(codeBlockMatch[1]);
    try {
      rawContent = decodeURIComponent(rawContent);
    } catch (_) {}

    // 3. 直接提取原生节点链接
    const directNodes = rawContent.match(nodeProtocolRegex) || [];
    nodeList.push(...directNodes);

    // 4. 匹配Base64块并解码提取节点
    const base64BlockRegex = /[A-Za-z0-9+/=]{80,}/g;
    const base64Blocks = rawContent.match(base64BlockRegex) || [];
    
    for (const block of base64Blocks) {
      const decodedContent = tryBase64Decode(block);
      if (decodedContent) {
        const decodedNodes = decodedContent.match(nodeProtocolRegex) || [];
        nodeList.push(...decodedNodes);
      }
    }
  }

  // 5. 去重+格式化
  return Array.from(new Set(nodeList)).map(node => node.trim());
}

// 主执行流程
(async () => {
  try {
    // 前置校验
    if (URLS.length === 0) {
      throw new Error('请配置待解析的网页链接（参数名：urls）');
    }

    let allNodes = [];
    for (const url of URLS) {
      console.log(`[正在处理] ${url}`);
      const html = await fetch(url);
      const nodes = parseNodes(html);
      allNodes.push(...nodes);
    }

    // 最终去重
    allNodes = Array.from(new Set(allNodes));

    // 结果反馈（泛用化提示文案）
    if (allNodes.length === 0) {
      notify('⚠️ 解析结果为空', '未提取到有效节点链接', '请确认目标页面包含支持的节点协议');
      $done();
      return;
    }

    const notifyTitle = isTest ? '🧪 测试解析完成' : '📦 节点提取完成';
    const notifySub = `共获取 ${allNodes.length} 个唯一节点`;
    const notifyBody = allNodes.join('\n');
    notify(notifyTitle, notifySub, notifyBody);

  } catch (error) {
    notify('❌ 解析异常', error.message, '请检查参数配置或目标链接有效性');
    console.error(`[错误详情] ${error.stack}`);
  } finally {
    $done();
  }
})();
// 拼多多打卡签到：首次手动打卡存请求，每天 8:20 重放
var KEY="pdd_sign_req";
if (typeof $request!=="undefined" && $request && $request.url) {
  var h={}; var src=$request.headers||{};
  Object.keys(src).forEach(function(k){ if(k[0]!==":") h[k]=src[k]; });
  $persistentStore.write(JSON.stringify({url:$request.url,headers:h,body:$request.body||""}),KEY);
  $notification.post("拼多多签到","请求已保存","每天 8:20 自动打卡");
  $done({});
} else {
  var raw=$persistentStore.read(KEY);
  if(!raw){ $notification.post("拼多多签到","还没存请求","先手动打卡一次"); $done(); }
  else { var r=JSON.parse(raw);
    $httpClient.post({url:r.url,headers:r.headers,body:r.body,timeout:15000,node:"DIRECT"},function(e,resp,data){
      $notification.post("拼多多签到", e?"失败":("完成 "+(resp?resp.status:"")), e?String(e):String(data||"").slice(0,120));
      $done();
    });
  }
}

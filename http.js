/**
 * Loon 自定义协议：带自定义请求头的 HTTP CONNECT 隧道（百度隧道）
 * 基于 Loon0x00/LoonExampleConfig 的 Script/http.js 修改
 *
 * 用法（[Proxy] 段）：
 * CN-百度隧道 = custom, 153.3.237.117, 443, script-path=baidu_http.js
 *
 * 注意：server 端口 443 是明文 HTTP，不要加 tls 参数。
 */

// 发给隧道服务器的 CONNECT 请求头（Host 会覆盖默认的目标主机）
const HEADERS = [
  ["Host", "sptest.baidu.com"],
  ["X-T5-Auth", "482857715"],
  ["Connection", "Keep-Alive"],
  ["User-Agent", "okhttp/3.11.0 Dalvik/2.1.0 (Linux; Build/RKQ1.200826.002) baiduboxapp/11.0.5.12 (Baidu; P1 11)"],
];

const ST_INIT = -1;     // 初始
const ST_SENT = 0;      // CONNECT 已写出，等待写入回调
const ST_WAIT = 1;      // 等待服务器响应头
const ST_FORWARD = 2;   // 隧道建立，透明转发

var httpStatus = ST_INIT;

function tunnelDidConnected() {
  if (!$session.proxy.isTLS) {
    sendConnect();
    httpStatus = ST_SENT;
  }
  return true;
}

function tunnelTLSFinished() {
  sendConnect();
  httpStatus = ST_SENT;
  return true;
}

function tunnelDidWrite() {
  if (httpStatus == ST_SENT) {
    httpStatus = ST_WAIT;
    // 一直读到响应头结束（\r\n\r\n）
    $tunnel.readTo($session, "\x0D\x0A\x0D\x0A");
    return false; // 中断 write 回调
  }
  return true;
}

function tunnelDidRead(data) {
  if (httpStatus == ST_WAIT) {
    const statusLine = toStr(data).split("\r\n")[0];
    console.log("baidu tunnel response: " + statusLine);
    if (/^HTTP\/1\.[01] 2\d\d/.test(statusLine)) {
      httpStatus = ST_FORWARD;
      $tunnel.established($session); // 开始转发
    } else {
      console.log("baidu tunnel handshake failed, check headers / auth / target");
    }
    return null; // 响应头不转发给客户端
  }
  return data;
}

function tunnelDidClose() {
  return true;
}

// ---- tools ----

function sendConnect() {
  const h = $session.conHost;
  const p = $session.conPort;
  const target = (h.indexOf(":") >= 0 ? "[" + h + "]" : h) + ":" + p;
  let req = "CONNECT " + target + " HTTP/1.1\r\n";
  for (const [k, v] of HEADERS) {
    req += k + ": " + v + "\r\n";
  }
  req += "\r\n";
  $tunnel.write($session, req);
}

function toStr(d) {
  if (typeof d === "string") return d;
  const u = new Uint8Array(d);
  let s = "";
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return s;
}

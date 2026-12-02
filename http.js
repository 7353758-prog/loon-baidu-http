/**
 * Loon 自定义 HTTP 代理协议 - 百度隧道版
 * 基于 Loon0x00/LoonExampleConfig Script/http.js 修改
 * 改动: _writeHttpHeader() 里把 Host 改成 sptest.baidu.com,
 * 并加上 X-T5-Auth 和百度 User-Agent
 *
 * 使用方式 [Proxy]:
 * CN-百度隧道 = custom, 183.240.98.84, 443, script-path=https://raw.githubusercontent.com/<你的用户名>/<仓库名>/main/http.js
 */

let HTTP_STATUS_INVALID = -1
let HTTP_STATUS_CONNECTED = 0
let HTTP_STATUS_WAITRESPONSE = 1
let HTTP_STATUS_FORWARDING = 2

var httpStatus = HTTP_STATUS_INVALID

function tunnelDidConnected() {
    console.log($session)
    if ($session.proxy.isTLS) {
        //https
    } else {
        //http
        _writeHttpHeader()
        httpStatus = HTTP_STATUS_CONNECTED
    }
    return true
}

function tunnelTLSFinished() {
    _writeHttpHeader()
    httpStatus = HTTP_STATUS_CONNECTED
    return true
}

function tunnelDidRead(data) {
    if (httpStatus == HTTP_STATUS_WAITRESPONSE) {
        //check http response code == 200
        //Assume success here
        console.log("http handshake success")
        httpStatus = HTTP_STATUS_FORWARDING
        $tunnel.established($session)//可以进行数据转发
        return null//不将读取到的数据转发到客户端
    } else if (httpStatus == HTTP_STATUS_FORWARDING) {
        return data
    }
}

function tunnelDidWrite() {
    if (httpStatus == HTTP_STATUS_CONNECTED) {
        console.log("write http head success")
        httpStatus = HTTP_STATUS_WAITRESPONSE
        $tunnel.readTo($session, "\x0D\x0A\x0D\x0A")//读取远端数据直到出现\r\n\r\n
        return false //中断wirte callback
    }
    return true
}

function tunnelDidClose() {
    return true
}

//Tools
function _writeHttpHeader() {
    let conHost = $session.conHost
    let conPort = $session.conPort
    var header = `CONNECT ${conHost}:${conPort} HTTP/1.1\r\nHost: sptest.baidu.com\r\nX-T5-Auth: 482857715\r\nUser-Agent: okhttp/3.11.0 Dalvik/2.1.0 (Linux; Build/RKQ1.200826.002) baiduboxapp/11.0.5.12 (Baidu; P1 11)\r\nConnection: Keep-Alive\r\nProxy-Connection: Keep-Alive\r\n\r\n`
    $tunnel.write($session, header)
}

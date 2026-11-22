// سكربت يعمل على بيئة اختبار معزولة فقط (انظر README.md)؛ لا توجّهه إلى الإنتاج.
// خادم SMTP محلي للاختبار: يقبل أي رسالة ويحفظها، ويعرض آخر رمز لكل بريد على HTTP :2526
import net from "node:net";
import http from "node:http";

const mails = []; // { to, subject }

function decodeSubject(raw) {
  const match = /^Subject: ([^\r\n]*(?:\r\n[ \t][^\r\n]*)*)/im.exec(raw);
  let subject = match ? match[1] : "";
  subject = subject.replace(/\r\n[ \t]/g, "");
  return subject.replace(/=\?UTF-8\?B\?([^?]*)\?=/gi, (_, b64) =>
    Buffer.from(b64, "base64").toString("utf8"),
  );
}

net
  .createServer((sock) => {
    let buf = "";
    let inData = false;
    let current = { to: [] };
    sock.write("220 sink ESMTP\r\n");

    sock.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      for (;;) {
        const end = inData ? buf.indexOf("\r\n.\r\n") : buf.indexOf("\r\n");
        if (end < 0) break;

        if (inData) {
          const raw = buf.slice(0, end);
          buf = buf.slice(end + 5);
          inData = false;
          mails.push({ to: current.to.join(","), subject: decodeSubject(raw) });
          current = { to: [] };
          sock.write("250 OK\r\n");
          continue;
        }

        const line = buf.slice(0, end);
        buf = buf.slice(end + 2);
        const upper = line.toUpperCase();

        if (upper.startsWith("EHLO")) sock.write("250-sink\r\n250-AUTH PLAIN LOGIN\r\n250 OK\r\n");
        else if (upper.startsWith("HELO")) sock.write("250 sink\r\n");
        else if (upper.startsWith("AUTH PLAIN")) sock.write("235 ok\r\n");
        else if (upper.startsWith("AUTH LOGIN")) sock.write("334 VXNlcm5hbWU6\r\n");
        else if (upper.startsWith("MAIL FROM")) sock.write("250 OK\r\n");
        else if (upper.startsWith("RCPT TO")) {
          const to = /<(.*)>/.exec(line);
          current.to.push(to ? to[1] : line);
          sock.write("250 OK\r\n");
        } else if (upper === "DATA") {
          inData = true;
          sock.write("354 go\r\n");
        } else if (upper === "QUIT") {
          sock.write("221 bye\r\n");
          sock.end();
        } else if (/^[A-Za-z0-9+/=]+$/.test(line)) {
          sock.write(line.length > 20 ? "235 ok\r\n" : "334 UGFzc3dvcmQ6\r\n");
        } else sock.write("250 OK\r\n");
      }
    });
    sock.on("error", () => {});
  })
  .listen(2525, "127.0.0.1");

http
  .createServer((req, res) => {
    const to = new URL(req.url, "http://x").searchParams.get("to");
    const found = [...mails].reverse().find((m) => m.to === to);
    const code = found ? (/\b(\d{6})\b/.exec(found.subject) || [])[1] : null;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ total: mails.length, found: Boolean(found), code }));
  })
  .listen(2526, "127.0.0.1");

console.log("sink up");

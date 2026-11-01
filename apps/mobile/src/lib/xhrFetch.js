// fetch مبسّط فوق XMLHttpRequest لإرسال FormData فيه ملفات من الهاتف
// ({ uri, name, type }). XHR في React Native يقرأ الملف مباشرة من القرص ويحسب
// Content-Length الذي يشترطه الخادم لطلبات الرفع. يعيد ما يحتاجه عميل الـ API:
// ok و status و json().

const TIMEOUT_MS = 90 * 1000;

export function xhrFetch(url, { method = "POST", headers = {}, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = TIMEOUT_MS;
    Object.entries(headers).forEach(([name, value]) => xhr.setRequestHeader(name, value));

    xhr.onload = () =>
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        json: async () => JSON.parse(xhr.responseText),
      });
    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("timeout"));

    if (signal) {
      signal.addEventListener("abort", () => {
        xhr.abort();
        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
      });
    }

    xhr.send(body);
  });
}

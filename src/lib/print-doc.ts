const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export { esc };

/** Opens an A4 RTL print window with school header, body HTML and signature lines. */
export function printDoc(title: string, subtitle: string, body: string, signatures: string[]) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>@page{size:A4;margin:14mm}body{font-family:Tajawal,Arial,sans-serif;color:#222}
header{display:flex;align-items:center;gap:12px;border-bottom:3px double #5a6b2f;padding-bottom:8px;margin-bottom:12px}
header img{width:56px;height:56px}h1{margin:0;font-size:20px;color:#3f4d1f}h2{margin:2px 0 0;font-size:14px;color:#555}
.stats{display:flex;gap:8px;margin:10px 0}.stats div{flex:1;border:1px solid #c9a94a;border-radius:8px;padding:8px;text-align:center}
.stats b{display:block;font-size:16px;color:#3f4d1f}table{width:100%;border-collapse:collapse;font-size:12px}
th,td{border:1px solid #bbb;padding:5px;text-align:right}th{background:#eef0e4}
.sig{display:flex;justify-content:space-between;margin-top:40px;gap:20px}.sig div{flex:1;text-align:center;border-top:1px dashed #555;padding-top:6px}
</style></head><body><header><img src="/favicon.svg" alt=""><div><h1>دار القرآن الكريم — ${esc(title)}</h1><h2>${esc(subtitle)}</h2></div></header>
${body}<div class="sig">${signatures.map((s) => `<div>${esc(s)}</div>`).join("")}</div>
<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`);
  w.document.close();
}

import fs from 'node:fs';
import path from 'node:path';

const escapeHtml = (text) => String(text ?? '').replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));

const TYPES = { '.png': 'image/png', '.mp4': 'video/mp4' };
const embed = (dir, file) => `data:${TYPES[path.extname(file)]};base64,${fs.readFileSync(path.join(dir, file)).toString('base64')}`;

const STYLE = `
:root{color-scheme:light dark;--bg:#f6f7f9;--card:#fff;--text:#111827;--muted:#5b6472;--line:#dfe3e8;--ok:#0f7a4a;--bad:#c02626;--accent:#1d5fd1}
@media (prefers-color-scheme:dark){:root{--bg:#111418;--card:#1a1f26;--text:#e8ebef;--muted:#9aa4b2;--line:#2d343e;--ok:#4ac58b;--bad:#f07171;--accent:#7eaefc}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 -apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:1120px;margin:0 auto;padding:32px 20px 80px}
h1{font-size:28px;line-height:1.25;margin:0 0 8px;text-wrap:balance}
h2{font-size:21px;line-height:1.3;margin:0}
p{margin:0}
code{font:13px ui-monospace,Menlo,monospace;overflow-wrap:anywhere}
a{color:var(--accent)}
.meta{color:var(--muted);font-size:14px}
.scroll{overflow-x:auto;margin:24px 0 40px;background:var(--card);border:1px solid var(--line);border-radius:10px}
table{border-collapse:collapse;width:100%;font-size:15px}
th,td{text-align:left;padding:10px 14px;border-bottom:1px solid var(--line);vertical-align:top}
tr:last-child td{border-bottom:0}
th{color:var(--muted);font-weight:600;font-size:13px}
td:first-child{width:40px;font-variant-numeric:tabular-nums}
.ok,.fail,.none{font-weight:600;white-space:nowrap}
.ok{color:var(--ok)}.fail{color:var(--bad)}.none{color:var(--muted)}
section{margin:0 0 56px;scroll-margin-top:16px}
.head{display:flex;gap:16px;justify-content:space-between;align-items:baseline;margin-bottom:6px}
.expect{margin-bottom:6px}
.files{color:var(--muted);margin-bottom:16px}
figure{margin:0 0 28px}
figcaption{margin-bottom:10px}
figcaption ol{margin:6px 0 0;padding:0;list-style:none}
figcaption li{display:flex;gap:8px;align-items:baseline;font-size:15px}
.n{flex:none;width:20px;height:20px;border-radius:50%;background:#dc2626;color:#fff;font-size:12px;font-weight:700;line-height:20px;text-align:center}
img,video{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:8px;background:#fff}
img{cursor:zoom-in}
.error{border-left:3px solid var(--bad);padding:8px 14px;margin:0 0 16px;background:var(--card)}
.problems{font-size:14px;color:var(--muted)}
.problems ul{margin:4px 0 0;padding-left:20px}
dialog{border:0;padding:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#000c;overflow:auto}
dialog img{width:auto;max-width:none;border:0;border-radius:0;cursor:zoom-out;margin:0 auto}
@media print{.scroll,section{break-inside:avoid}img{cursor:auto}}`;

function badge(result) {
  if (!result) return '<span class="none">Chưa chạy</span>';
  return result.status === 'ok' ? '<span class="ok">Đạt</span>' : '<span class="fail">Không chạy được</span>';
}

function caption(step, index) {
  const notes = step.notes.map((note, i) => `<li><span class="n">${i + 1}</span><span>${escapeHtml(note)}</span></li>`).join('');
  return `<figcaption><strong>Bước ${index + 1}.</strong> ${escapeHtml(step.text)}${notes ? `<ol>${notes}</ol>` : ''}</figcaption>`;
}

function body(dir, mode, item, result) {
  if (!result) return '';
  const parts = [];
  if (result.status === 'fail') {
    parts.push(`<div class="error"><strong>Dừng ở ${escapeHtml(result.error)}</strong></div>`);
    if (fs.existsSync(path.join(dir, result.failImage))) {
      parts.push(`<figure><figcaption>Màn hình lúc dừng</figcaption><img alt="Màn hình lúc dừng" src="${embed(dir, result.failImage)}"></figure>`);
    }
  } else if (mode === 'video') {
    parts.push(`<figure><video controls preload="metadata" src="${embed(dir, result.media[0])}"></video></figure>`);
    parts.push(result.steps.map((step, index) => `<figure>${caption(step, index)}</figure>`).join(''));
  } else {
    parts.push(result.steps.map((step, index) => `<figure>${caption(step, index)}<img alt="${escapeHtml(`${item.title}, bước ${index + 1}`)}" src="${embed(dir, step.image)}"></figure>`).join(''));
  }
  if (result.problems.length) {
    parts.push(`<div class="problems">Lỗi ghi nhận khi chạy:<ul>${result.problems.map((text) => `<li><code>${escapeHtml(text)}</code></li>`).join('')}</ul></div>`);
  }
  return parts.join('');
}

export function writeReport({ dir, mode, meta, cases, results }) {
  const rows = cases.map((item, index) => `<tr><td>${index + 1}</td><td><a href="#${item.id}">${escapeHtml(item.title)}</a></td><td>${escapeHtml(item.expect)}</td><td>${badge(results[item.id])}</td></tr>`).join('');
  const sections = cases.map((item, index) => {
    const result = results[item.id];
    const files = item.files?.length ? `<p class="files">${item.files.map((file) => `<code>${escapeHtml(file)}</code>`).join(', ')}</p>` : '';
    return `<section id="${item.id}"><div class="head"><h2>${index + 1}. ${escapeHtml(item.title)}</h2>${badge(result)}</div><p class="expect">Cần thấy: ${escapeHtml(item.expect)}</p>${files}${body(dir, mode, item, result)}</section>`;
  }).join('');
  const when = new Date().toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
  const dirty = meta.dirty ? `, kèm ${meta.dirty} file chưa commit` : '';
  const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(meta.title)}</title><style>${STYLE}</style></head>
<body><main>
<h1>${escapeHtml(meta.title)}</h1>
<p class="meta">Nhánh <code>${escapeHtml(meta.branch)}</code>, commit <code>${escapeHtml(meta.commit)}</code>${dirty}. Chụp trên ${escapeHtml(meta.url)} lúc ${escapeHtml(when)}.</p>
<div class="scroll"><table><thead><tr><th>#</th><th>Trường hợp</th><th>Cần thấy</th><th>Kết quả</th></tr></thead><tbody>${rows}</tbody></table></div>
${sections}
</main><dialog aria-label="Ảnh phóng to"><img alt=""></dialog>
<script>
const dialog=document.querySelector('dialog');
document.querySelectorAll('figure img').forEach((image)=>image.addEventListener('click',()=>{dialog.firstElementChild.src=image.src;dialog.firstElementChild.alt=image.alt;dialog.showModal()}));
dialog.addEventListener('click',()=>dialog.close());
</script></body></html>`;
  const file = path.join(dir, `evidence-${mode}.html`);
  fs.writeFileSync(file, html);
  return file;
}

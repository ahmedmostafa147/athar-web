// Adds to the month's support total: starts the «Support amount» workflow on
// athar-mushaf-fonts, then waits for it. The page holds no secret; the owner's
// key lives in this browser only and is sent to api.github.com only.
const API = 'https://api.github.com/repos/ahmedmostafa147/athar-mushaf-fonts';
const FLOW = `${API}/actions/workflows/support.yml`;
const KEY = 'athar_support_token';
const $ = (id) => document.getElementById(id);
const say = (text) => { $('status').textContent = text; };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function call(url, options = {}) {
  const token = localStorage.getItem(KEY);
  return fetch(url, {
    ...options,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

async function showTotal() {
  try {
    const res = await call(`${API}/releases/tags/reciter-photos-v1`);
    if (!res.ok) throw new Error(res.status);
    const file = (await res.json()).assets.find((a) => a.name === 'support.json');
    const m = /^(\d+)\/(\d+) (\d{4}-\d{2})$/.exec(file?.label ?? '');
    if (!m) throw new Error('label');
    $('total').textContent = `${m[1]} من ${m[2]} ج`;
    $('month').textContent = `شهر ${m[3]}`;
    $('bar').value = Number(m[2]) ? Math.min(1, m[1] / m[2]) : 0;
  } catch {
    $('total').textContent = 'تعذّر قراءة المبلغ';
  }
}

function showForms() {
  const ready = !!localStorage.getItem(KEY);
  $('setup').hidden = ready;
  $('add').hidden = !ready;
  $('forget').hidden = !ready;
}

async function finished(id) {
  for (let i = 0; i < 40; i++) {
    await wait(3000);
    try {
      const res = await call(`${FLOW}/runs?event=workflow_dispatch&per_page=10`);
      if (!res.ok) continue;
      const run = (await res.json()).workflow_runs
        .find((r) => r.display_title === `support ${id}`);
      if (run?.status === 'completed') return run.conclusion;
    } catch { /* connection dropped: ask again */ }
  }
  return 'unknown';
}

$('setup').addEventListener('submit', (e) => {
  e.preventDefault();
  localStorage.setItem(KEY, $('token').value.trim());
  $('token').value = '';
  say('');
  showForms();
  showTotal();
});

$('forget').addEventListener('click', () => {
  localStorage.removeItem(KEY);
  say('المفتاح اتمسح من الجهاز ده.');
  showForms();
});

$('add').addEventListener('submit', async (e) => {
  e.preventDefault();
  const sign = Number(e.submitter?.value ?? 1);
  const digits = $('amount').value.trim()
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  if (!/^[1-9]\d{0,5}$/.test(digits)) {
    say('اكتب رقم صحيح من غير كسور.');
    return;
  }
  if (sign < 0 && !confirm(`تنقص ${digits} جنيه؟`)) return;

  const buttons = $('add').querySelectorAll('button');
  buttons.forEach((b) => { b.disabled = true; });
  say('بيتسجّل… حوالي نص دقيقة، ماتقفلش الصفحة.');
  try {
    const id = crypto.randomUUID();
    const res = await call(`${FLOW}/dispatches`, {
      method: 'POST',
      body: JSON.stringify({
        ref: 'main',
        inputs: { amount: String(sign * Number(digits)), request_id: id },
      }),
    });
    if (!res.ok) {
      say([401, 403, 404].includes(res.status)
        ? 'المفتاح غلط أو انتهى أو ناقصه صلاحية Actions. امسحه واعمل واحد جديد.'
        : `GitHub رفض الطلب (${res.status}). المبلغ ماتسجّلش.`);
      return;
    }
    $('amount').value = '';
    const result = await finished(id);
    await showTotal();
    say(result === 'success' ? 'تمام، المبلغ اتسجّل ✓'
      : result === 'unknown' ? 'لسه ماتأكدناش. حدّث الصفحة وشوف الرقم قبل ما تعيد.'
      : 'حصل عطل. راجع الرقم اللي فوق قبل ما تعيد.');
  } catch {
    say('النت قطع. حدّث الصفحة وشوف الرقم قبل ما تعيد.');
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
});

showForms();
showTotal();

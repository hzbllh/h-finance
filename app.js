
const KEY = 'hfinance_v1_data';

const seed = {
  version: 1,
  asOf: '',
  accounts: [],
  debts: [],
  ccg: [],
  allocations: [],
  transactions: [],
  ccgNote: ''
};

function cloneSeed() {
  return JSON.parse(JSON.stringify(seed));
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || cloneSeed();
  } catch (error) {
    return cloneSeed();
  }
}

let data = load();
let supabase = null;
let session = null;

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
  render();
  cloudSave();
}

const money = n => 'RM' + Number(n || 0).toLocaleString('en-MY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const sum = arr => arr.reduce((s, x) => s + Number(x.balance || 0), 0);

function el(id) {
  return document.getElementById(id);
}

function render() {
  const total = sum(data.accounts);
  const debt = sum(data.debts);

  const pending = data.ccg
    .filter(x => !['Dibayar', 'Free'].includes(x.status))
    .reduce((s, x) => s + Number(x.amount || 0), 0);

  el('totalMoney').textContent = money(total);
  el('totalDebt').textContent = money(debt);
  el('debtTotal').textContent = money(debt);
  el('debtCount').textContent = data.debts.length;

  el('ccgPending').textContent = money(pending);
  el('ccgPending2').textContent = money(pending);

  el('netBalance').textContent =
    (total - debt < 0 ? '−' : '') + money(Math.abs(total - debt));

  const rows = data.accounts.map(a => `
    <div class="item">
      <div>
        <strong>${esc(a.name)}</strong>
        <small>${esc(a.group)}</small>
      </div>
      <div class="amount">${money(a.balance)}</div>
    </div>
  `).join('');

  el('accountsList').innerHTML = rows || empty();

  el('accountPreview').innerHTML = data.accounts.slice(0, 4).map(a => `
    <div class="item">
      <div>
        <strong>${esc(a.name)}</strong>
        <small>${esc(a.group)}</small>
      </div>
      <div class="amount">${money(a.balance)}</div>
    </div>
  `).join('');

  el('debtsList').innerHTML = data.debts.map(d => `
    <div class="item">
      <div>
        <strong>${esc(d.name)}</strong>
        <small>${esc(d.kind)}</small>
      </div>
      <div class="amount">
        ${money(d.balance)}
        <button class="link" data-pay="${d.id}">Bayar</button>
      </div>
    </div>
  `).join('') || empty();

  el('ccgList').innerHTML = data.ccg.map(c => `
    <div class="item">
      <div>
        <strong>${esc(c.name)} · ${c.boxes} box</strong>
        <small>${esc(c.status)}</small>
      </div>
      <div class="amount">
        ${money(c.amount)}
        ${c.status !== 'Dibayar' && c.status !== 'Free'
          ? `<button class="link" data-collect="${c.id}">Terima</button>`
          : ''}
      </div>
    </div>
  `).join('');

  el('allocationList').innerHTML = data.allocations.map(a => `
    <div class="item">
      <div>
        <strong>${esc(a.name)}</strong>
        <small>Sasaran ${money(a.target)}</small>
      </div>
      <div class="amount">${money(a.current)}</div>
    </div>
  `).join('');

  el('transactionList').innerHTML = data.transactions.slice().reverse().map(t => `
    <div class="item">
      <div>
        <strong>${esc(t.note)}</strong>
        <small>${esc(t.date)} · ${esc(t.accountName)}</small>
      </div>
      <div class="amount" style="color:${t.type === 'income' ? '#83dfc3' : '#ff9ca6'}">
        ${t.type === 'income' ? '+' : '−'}${money(t.amount)}
      </div>
    </div>
  `).join('') || empty('Belum ada transaksi baharu.');
}

function empty(msg = 'Tiada rekod.') {
  return `<div class="empty">${msg}</div>`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function page(id) {
  document.querySelectorAll('.page').forEach(p =>
    p.classList.toggle('active', p.id === id)
  );

  document.querySelectorAll('.bottom button').forEach(b =>
    b.classList.toggle('selected', b.dataset.page === id)
  );
}

document.addEventListener('click', e => {
  const p = e.target.closest('[data-page]');
  if (p) page(p.dataset.page);

  const a = e.target.closest('[data-action]');
  if (a) openTransaction(a.dataset.action);

  const pay = e.target.closest('[data-pay]');
  if (pay) payDebt(pay.dataset.pay);

  const collect = e.target.closest('[data-collect]');
  if (collect) collectCCG(collect.dataset.collect);
});

function field(label, name, type = 'text', value = '', extra = '') {
  return `
    <label class="field">
      ${label}
      <input name="${name}" type="${type}" value="${esc(value)}" ${extra} required>
    </label>
  `;
}

function selectField(label, name, options) {
  return `
    <label class="field">
      ${label}
      <select name="${name}">
        ${options.map(o => `
          <option value="${esc(o.value)}">${esc(o.label)}</option>
        `).join('')}
      </select>
    </label>
  `;
}

function openModal(title, html, onSave) {
  el('modalTitle').textContent = title;
  el('formFields').innerHTML = html;
  el('modal').showModal();

  el('entryForm').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);

    if (onSave(fd) !== false) {
      el('modal').close();
    }
  };
}

function openTransaction(type) {
  const opts = data.accounts.map(a => ({
    value: a.id,
    label: a.name
  }));

  openModal(
    type === 'income' ? 'Wang masuk' : 'Wang keluar',

    field('Jumlah (RM)', 'amount', 'number', '', 'step="0.01" min="0.01"') +
    field('Catatan', 'note') +
    selectField('Akaun', 'account', opts),

    fd => {
      const amount = Number(fd.get('amount'));
      const a = data.accounts.find(x => x.id === fd.get('account'));

      if (!a || !amount || amount <= 0) return false;

      a.balance += type === 'income' ? amount : -amount;

      data.transactions.push({
        id: crypto.randomUUID(),
        type,
        amount,
        note: fd.get('note'),
        account: a.id,
        accountName: a.name,
        date: new Date().toISOString().slice(0, 10)
      });

      save();
    }
  );
}

function payDebt(id) {
  const d = data.debts.find(x => x.id === id);
  if (!d) return;

  openModal(
    'Bayar hutang · ' + d.name,

    field('Jumlah bayaran (RM)', 'amount', 'number', '', 
      `step="0.01" min="0.01" max="${d.balance}"`) +

    selectField('Bayar daripada', 'account',
      data.accounts.map(a => ({ value: a.id, label: a.name }))),

    fd => {
      const n = Number(fd.get('amount'));
      const a = data.accounts.find(x => x.id === fd.get('account'));

      if (!a || !n || n > d.balance || n > a.balance) {
        alert('Jumlah melebihi baki hutang atau baki akaun.');
        return false;
      }

      d.balance -= n;
      a.balance -= n;

      data.transactions.push({
        id: crypto.randomUUID(),
        type: 'expense',
        amount: n,
        note: 'Bayaran hutang: ' + d.name,
        account: a.id,
        accountName: a.name,
        date: new Date().toISOString().slice(0, 10)
      });

      save();
    }
  );
}

function collectCCG(id) {
  const c = data.ccg.find(x => x.id === id);
  if (!c) return;

  if (!confirm(
    'Tandakan kutipan ' + c.name +
    ' sebanyak ' + money(c.amount) + ' sebagai diterima?'
  )) return;

  c.status = 'Dibayar';
  save();
}

el('addAccount').onclick = () => openModal(
  'Tambah akaun',

  field('Nama akaun', 'name') +
  field('Kategori', 'group') +
  field('Baki awal (RM)', 'balance', 'number', '0', 'step="0.01" min="0"'),

  fd => {
    data.accounts.push({
      id: crypto.randomUUID(),
      name: fd.get('name'),
      group: fd.get('group'),
      balance: Number(fd.get('balance'))
    });

    save();
  }
);

el('ccgAdd').onclick = () => openModal(
  'Tambah pembeli CCG',

  field('Nama pembeli', 'name') +
  field('Bilangan box', 'boxes', 'number', '1', 'min="1"') +
  field('Jumlah (RM)', 'amount', 'number', '0', 'min="0" step="0.01"') +

  selectField('Status', 'status',
    ['Belum bayar', 'Dibayar', 'Beg kuning', 'Free']
      .map(x => ({ value: x, label: x }))
  ),

  fd => {
    data.ccg.push({
      id: crypto.randomUUID(),
      name: fd.get('name'),
      boxes: Number(fd.get('boxes')),
      amount: Number(fd.get('amount')),
      status: fd.get('status')
    });

    save();
  }
);

el('exportBtn').onclick = () => {
  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: 'application/json' }
  );

  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'H-Finance-backup-' +
    new Date().toISOString().slice(0, 10) + '.json';

  a.click();
  URL.revokeObjectURL(a.href);
};

el('importFile').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;

  try {
    const d = JSON.parse(await f.text());

    if (!d.accounts || !d.debts || !d.ccg) throw Error();

    if (confirm('Import akan menggantikan semua data semasa. Teruskan?')) {
      data = d;
      save();
      alert('Backup berjaya diimport.');
    }
  } catch {
    alert('Fail backup tidak sah.');
  }

  e.target.value = '';
};

el('resetBtn').onclick = () => {
  if (confirm('Pulihkan data asal? Semua perubahan setempat akan diganti.')) {
    data = cloneSeed();
    save();
  }
};

async function initCloud() {
  const cfg = window.HF_CONFIG || {};

  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) {
    el('syncState').textContent = 'Offline · simpanan telefon';
    return;
  }

  supabase = window.supabase.createClient(
    cfg.SUPABASE_URL,
    cfg.SUPABASE_ANON_KEY
  );

  const { data: s } = await supabase.auth.getSession();
  session = s.session;

  updateAuth();

  supabase.auth.onAuthStateChange((_e, s) => {
    session = s;
    updateAuth();
    if (s) cloudLoad();
  });
}

function updateAuth() {
  el('googleLogin').classList.toggle('hidden', !!session);
  el('googleLogout').classList.toggle('hidden', !session);

  el('authText').textContent = session
    ? 'Log masuk sebagai ' + session.user.email + '. Backup cloud boleh diselaraskan.'
    : 'Google Sign-In belum disambungkan atau belum login.';

  el('syncState').textContent = session
    ? 'Google · cloud sync'
    : 'Offline · simpanan telefon';
}

el('googleLogin').onclick = async () => {
  if (!supabase) {
    alert('Konfigurasi Supabase belum dimasukkan. Rujuk README.md.');
    return;
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.href }
  });

  if (error) alert(error.message);
};

el('googleLogout').onclick = async () => {
  await supabase.auth.signOut();
  session = null;
  updateAuth();
};

async function cloudSave() {
  if (!session || !supabase) return;

  const { error } = await supabase
    .from('finance_backups')
    .upsert({
      user_id: session.user.id,
      payload: data,
      updated_at: new Date().toISOString()
    });

  if (error) {
    el('syncState').textContent = 'Cloud sync gagal · data masih di telefon';
  } else {
    el('syncState').textContent = 'Disimpan di telefon & cloud';
  }
}

async function cloudLoad() {
  if (!session || !supabase) return;

  const { data: r, error } = await supabase
    .from('finance_backups')
    .select('payload')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (error) {
    el('syncState').textContent = 'Cloud tidak dapat dibaca';
    return;
  }

  if (r?.payload && confirm('Backup cloud dijumpai. Gantikan data telefon dengan backup cloud?')) {
    data = r.payload;
    localStorage.setItem(KEY, JSON.stringify(data));
    render();
  } else {
    cloudSave();
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
initCloud();

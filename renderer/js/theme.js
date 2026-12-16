// Jago PDF - pengaturan tema tampilan (selaras warna logo Indigo-Oranye + pilihan Light, Dark, dan tema lain).
const Theme = {
  LIST: [
    { id: 'system', name: 'Ikuti sistem', desc: 'Otomatis terang/gelap mengikuti Windows atau Linux', colors: ['#eef0f6', '#171822', '#3d1fd1', '#ff5c39'] },
    { id: 'light', name: 'Jago Terang', desc: 'Terang bersih selaras warna logo Indigo & Oranye', colors: ['#eef0f6', '#ffffff', '#3d1fd1', '#ff5c39'] },
    { id: 'dark', name: 'Jago Gelap', desc: 'Mode gelap nyaman di mata dengan aksen Indigo-Oranye', colors: ['#171822', '#282b3d', '#7c6cff', '#ff6b4a'] },
    { id: 'warm', name: 'Kertas Hangat', desc: 'Nuansa krem lembut seperti kertas cetak', colors: ['#f3ede2', '#fffdf9', '#e04d2b', '#3d1fd1'] },
    { id: 'indigo', name: 'Malam Indigo', desc: 'Gelap biru indigo pekat dengan sorotan Oranye', colors: ['#110d29', '#221b4f', '#ff5c39', '#8b7dff'] },
    { id: 'studio', name: 'Studio Abu', desc: 'Abu-abu netral studio percetakan agar warna tetap akurat', colors: ['#1e2022', '#303337', '#ff5c39', '#7c6cff'] },
  ],
  has(id) { return Theme.LIST.some((t) => t.id === id); },
  current() { const v = store.get('theme', 'system'); return Theme.has(v) ? v : 'system'; },
  apply(id) {
    const v = Theme.has(id) ? id : 'system';
    document.documentElement.dataset.theme = v;
    return v;
  },
  set(id) {
    const v = Theme.apply(id);
    store.set('theme', v);
    return v;
  },
  init() { Theme.apply(Theme.current()); },
  open() {
    const prev = Theme.current();
    let active = prev;
    const cards = [];
    const sync = () => cards.forEach((c) => c.classList.toggle('on', c.dataset.id === active));
    const grid = h('div', { class: 'theme-grid' }, Theme.LIST.map((t) => {
      const sw = h('div', { class: 'theme-swatches' }, t.colors.map((hex) => h('span', { class: 'theme-dot', style: { background: hex } })));
      const card = h('button', {
        type: 'button',
        class: 'theme-card' + (t.id === active ? ' on' : ''),
        'data-id': t.id,
        onclick: () => { active = Theme.set(t.id); sync(); },
      }, sw, h('b', {}, t.name), h('small', {}, t.desc));
      cards.push(card);
      return card;
    }));
    modal('Tema tampilan', [
      h('div', { class: 'hint' }, 'Pilih tampilan yang paling nyaman untuk bekerja. Tampilan langsung berubah saat diklik.'),
      grid,
    ], [
      { label: 'Batal', run: (c) => { Theme.set(prev); c(); } },
      { label: 'OK', primary: true, run: (c) => { Theme.set(active); c(); toast('Tema diubah: ' + (Theme.LIST.find((t) => t.id === active)?.name || active)); } },
    ]);
  },
};

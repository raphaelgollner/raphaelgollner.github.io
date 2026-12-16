// Dados e utilitários da página.
// Lê o feed (jogos do itch.io + vídeos do YouTube) que o GitHub Action atualiza.
window.R4Z = (() => {
    // Textos escritos à mão para os jogos. Jogo novo no itch aparece mesmo sem entrada aqui.
    const GAME_NOTES = {
        'idlefactory': {
            blurb: 'Jogo incremental de automação num mapa isométrico gerado proceduralmente: monte a linha de produção e deixe a fábrica rodar.',
            progress: 0.45,
        },
        'pulse-factor': {
            blurb: 'Sim espacial arcade num sistema estelar vivo: voe, minere, negocie e lute. Inspirado em Avorion, Everspace e Elite: Dangerous.',
            progress: 0.15,
        },
        'the-lurking-fear': {
            title: 'The Lurking Fear',
            blurb: 'Meu TCC: jogo de tabuleiro com elementos de RPG e um app Android em realidade aumentada que sorteia cartas e mostra as criaturas em 3D.',
            tag: 'TCC',
        },
        'starmazepc': {
            blurb: 'Labirinto espacial feito originalmente para VR no Android. Esta é uma versão para PC, adaptada como estudo.',
            tag: 'Faculdade · 2018',
        },
    };
    // Ordem fixa dos destaques; jogos fora desta lista vêm depois, na ordem do itch.io.
    const ORDER = ['pulse-factor', 'idlefactory'];
    const rank = (g) => { const i = ORDER.indexOf(slug(g.url)); return i < 0 ? ORDER.length : i; };

    const STATUS = {
        'In development': ['Em desenvolvimento', 'dev'],
        'Prototype': ['Protótipo', 'proto'],
        'Released': ['Lançado', 'live'],
        'On hold': ['Pausado', 'hold'],
        'Canceled': ['Cancelado', 'hold'],
    };
    const YT_UPLOADS = 'UUQ6ZV6V-MYi5WFcZnn1TT0w';
    const LINKS = {
        itch: 'https://raphaelgollner.itch.io',
        youtube: 'https://www.youtube.com/@truer4zz0r',
        subscribe: 'https://www.youtube.com/@truer4zz0r?sub_confirmation=1',
    };

    const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const parse = (s) => Date.parse(String(s || '').replace(' @ ', ' '));
    const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
    const ago = (s) => {
        const t = parse(s);
        if (!t) return '';
        const d = (t - Date.now()) / 864e5;
        if (Math.abs(d) < 1) return 'hoje';
        if (Math.abs(d) < 30) return rtf.format(Math.round(d), 'day');
        if (Math.abs(d) < 365) return rtf.format(Math.round(d / 30), 'month');
        return rtf.format(Math.round(d / 365), 'year');
    };
    const pad = (n, w = 2) => String(n).padStart(w, '0');
    const slug = (url) => url.split('/').filter(Boolean).pop();
    const cleanTitle = (t) => t.replace(/\s+-\s*/g, ' — ').replace(/\s{2,}/g, ' ').trim();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function game(g) {
        const n = GAME_NOTES[slug(g.url)] || {};
        const [status, kind] = STATUS[g.status] || [g.status || '', 'proto'];
        return {
            url: g.url,
            title: n.title || g.title,
            blurb: n.blurb || g.blurb,
            cover: g.cover || g.thumb,
            thumb: g.thumb || g.cover,
            status, kind,
            tag: n.tag || '',
            genre: g.genre || '',
            platforms: (g.platforms || []).join(' / '),
            updated: g.updated ? ago(g.updated) : '',
            updatedAt: parse(g.updated) || 0,
            progress: n.progress || 0,
        };
    }
    function video(v) {
        return {
            id: v.id, url: v.url,
            title: cleanTitle(v.title),
            when: ago(v.published),
            views: v.views || 0,
            thumb: `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg`,
            big: `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/maxresdefault.jpg`,
            fallback: `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg`,
        };
    }

    async function load(url = 'data/feed.json') {
        try {
            const r = await fetch(url, { cache: 'no-cache' });
            if (!r.ok) throw new Error(r.status);
            const f = await r.json();
            return { ok: true, games: (f.games || []).map(game).sort((a, b) => rank(a) - rank(b)), videos: (f.videos || []).map(video), updatedAt: f.updatedAt };
        } catch {
            return { ok: false, games: [], videos: [], updatedAt: null };
        }
    }

    // Player leve: mostra a capa e só carrega o iframe do YouTube no clique.
    function player(el, v, { autoplay = false, badge = 'Assistir' } = {}) {
        if (!v) {
            el.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/videoseries?list=${YT_UPLOADS}" title="Vídeos do canal" loading="lazy" allowfullscreen></iframe>`;
            return;
        }
        el.classList.toggle('is-playing', autoplay);
        if (autoplay) {
            el.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
            return;
        }
        el.innerHTML = `<button type="button" class="pl-btn" aria-label="Reproduzir: ${esc(v.title)}">
            <img src="${v.big}" alt="" onerror="this.onerror=null;this.src='${v.fallback}'">
            <span class="pl-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4v16l13-8z"/></svg>${esc(badge)}</span>
        </button>`;
        el.querySelector('button').onclick = () => player(el, v, { autoplay: true, badge });
    }

    // Revela elementos com a classe .rv quando entram na tela.
    function reveal() {
        const els = document.querySelectorAll('.rv:not(.in)');
        if (reduced || !('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
        const io = new IntersectionObserver((es) => es.forEach((e) => {
            if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        }), { threshold: 0.08 });
        els.forEach((e) => io.observe(e));
    }

    const latestPatch = (games) => games.filter((g) => g.updatedAt).sort((a, b) => b.updatedAt - a.updatedAt)[0];

    return { load, player, reveal, esc, pad, ago, latestPatch, LINKS, reduced };
})();

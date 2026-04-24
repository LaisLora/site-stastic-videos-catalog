/* =================================================================
   app.js — Lógica principal
   - Carrega catálogo de videos.json
   - Renderiza cards, categorias, séries de livros e favoritos
   - Gerencia busca, filtros, modal do player e tema
   - Respeita LGPD (embeds só carregam com consentimento)
   ================================================================= */
(function () {
  'use strict';

  /* --------- Estado --------- */
  const state = {
    videos: [],
    categorias: [],
    series: [],
    categoriaAtual: 'todas',
    termoBusca: '',
    videoAtual: null,
  };

  /* --------- Utilidades --------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function setText(el, value) {
    if (el) el.textContent = value == null ? '' : String(value);
  }

  function normalizar(txt) {
    return String(txt || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
  }

  // Sanitizador defensivo — não usamos innerHTML em lugar nenhum com
  // dados do catálogo, mas esta função serve como última barreira.
  function limpar(txt, max = 200) {
    return String(txt || '').replace(/[<>]/g, '').slice(0, max);
  }

  function isHttpUrl(u) {
    return typeof u === 'string' && /^https?:\/\//.test(u);
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(null, args), ms);
    };
  }

  /* --------- Tema (light/dark) --------- */
  const THEME_KEY = 'psm_tema_v1';
  function aplicarTema(tema) {
    document.documentElement.setAttribute('data-theme', tema);
    const btn = $('#themeToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', tema === 'dark' ? 'true' : 'false');
      const icon = btn.querySelector('.theme-icon');
      if (icon) icon.textContent = tema === 'dark' ? '☀️' : '🌙';
    }
  }
  function initTema() {
    let tema = null;
    try { tema = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (!tema) {
      tema = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    aplicarTema(tema);
    const btn = $('#themeToggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const atual = document.documentElement.getAttribute('data-theme');
        const novo = atual === 'dark' ? 'light' : 'dark';
        aplicarTema(novo);
        try { localStorage.setItem(THEME_KEY, novo); } catch (e) {}
      });
    }
  }

  /* --------- Carregamento do catálogo --------- */
  async function carregarCatalogo() {
    try {
      const resp = await fetch('data/videos.json', { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      return validarCatalogo(data);
    } catch (err) {
      try {
        const resp2 = await fetch('./data/videos.json');
        const data2 = await resp2.json();
        return validarCatalogo(data2);
      } catch (_) {
        console.warn('[PSM] Não foi possível carregar videos.json:', err);
        return { videos: [], categorias: [], series: [] };
      }
    }
  }

  function validarCatalogo(data) {
    const saida = { videos: [], categorias: [], series: [] };
    if (!data || typeof data !== 'object') return saida;

    if (Array.isArray(data.categorias)) {
      saida.categorias = data.categorias
        .filter((c) => c && typeof c.id === 'string' && typeof c.nome === 'string')
        .map((c) => ({
          id: limpar(c.id, 40),
          nome: limpar(c.nome, 60),
          emoji: limpar(c.emoji, 10),
        }));
    }

    if (Array.isArray(data.series)) {
      saida.series = data.series
        .filter((s) => s && typeof s.id === 'string' && typeof s.nome === 'string')
        .map((s) => ({
          id: limpar(s.id, 60),
          nome: limpar(s.nome, 80),
          livro_ordem: Number.isFinite(s.livro_ordem) ? s.livro_ordem : 99,
          autor: limpar(s.autor, 120),
          apresentador: limpar(s.apresentador, 80),
          descricao: limpar(s.descricao, 300),
          playlistUrl: isHttpUrl(s.playlistUrl) ? s.playlistUrl.slice(0, 300) : '',
          capa_emoji: limpar(s.capa_emoji, 10),
          cor: /^#[0-9a-fA-F]{3,8}$/.test(s.cor || '') ? s.cor : '',
        }))
        .sort((a, b) => a.livro_ordem - b.livro_ordem);
    }

    if (Array.isArray(data.videos)) {
      const idsVistos = new Set();
      saida.videos = data.videos
        .filter((v) => v && typeof v === 'object')
        .map((v) => ({
          id: limpar(v.id, 60),
          titulo: limpar(v.titulo, 150),
          youtubeId: limpar(v.youtubeId, 20).replace(/[^a-zA-Z0-9_-]/g, ''),
          categoria: limpar(v.categoria, 40),
          serie: limpar(v.serie, 60),
          ordem: Number.isFinite(v.ordem) ? v.ordem : 999,
          capitulo: limpar(v.capitulo, 80),
          canal: limpar(v.canal, 80),
          canalUrl: isHttpUrl(v.canalUrl) ? v.canalUrl.slice(0, 300) : '',
          descricao: limpar(v.descricao, 280),
          duracao: limpar(v.duracao, 10),
        }))
        .filter((v) => {
          if (!v.id || !v.youtubeId || !v.titulo) return false;
          if (idsVistos.has(v.id)) return false;
          idsVistos.add(v.id);
          return true;
        });
    }

    return saida;
  }

  /* --------- Renderização dos cards --------- */
  function criarCard(video, opts = {}) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'video-card';
    if (opts.compact) card.classList.add('video-card-compact');
    card.setAttribute('data-video-id', video.id);
    card.setAttribute('aria-label', `Assistir: ${video.titulo}. Canal: ${video.canal}.`);

    const thumb = document.createElement('div');
    thumb.className = 'video-thumb';

    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 320;
    img.height = 180;
    img.alt = `Miniatura do vídeo: ${video.titulo}`;
    img.src = `https://img.youtube.com/vi/${encodeURIComponent(video.youtubeId)}/mqdefault.jpg`;
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.removeAttribute('src');
      thumb.style.background = 'var(--color-accent-soft)';
    });
    thumb.appendChild(img);

    if (video.duracao) {
      const dur = document.createElement('span');
      dur.className = 'video-duracao';
      dur.textContent = video.duracao;
      dur.setAttribute('aria-label', `Duração: ${video.duracao}`);
      thumb.appendChild(dur);
    }

    // Badge de ordem para vídeos em série
    if (opts.showOrdem && video.ordem && video.ordem < 999) {
      const ord = document.createElement('span');
      ord.className = 'video-ordem';
      ord.textContent = `Ep. ${String(video.ordem).padStart(2, '0')}`;
      thumb.appendChild(ord);
    }

    const play = document.createElement('span');
    play.className = 'play-overlay';
    play.setAttribute('aria-hidden', 'true');
    play.textContent = '▶';
    thumb.appendChild(play);

    const info = document.createElement('div');
    info.className = 'video-info';

    const titulo = document.createElement('span');
    titulo.className = 'video-titulo';
    titulo.textContent = video.titulo;
    info.appendChild(titulo);

    const canal = document.createElement('span');
    canal.className = 'video-canal';
    canal.textContent = video.canal;
    info.appendChild(canal);

    if (video.capitulo && opts.showCapitulo) {
      const cap = document.createElement('span');
      cap.className = 'video-capitulo';
      cap.textContent = video.capitulo;
      info.appendChild(cap);
    }

    if (!opts.hideCategoria) {
      const catInfo = state.categorias.find((c) => c.id === video.categoria);
      if (catInfo) {
        const tag = document.createElement('span');
        tag.className = 'video-cat-tag';
        tag.textContent = `${catInfo.emoji || ''} ${catInfo.nome}`.trim();
        info.appendChild(tag);
      }
    }

    card.appendChild(thumb);
    card.appendChild(info);

    card.addEventListener('click', () => abrirPlayer(video.id));

    return card;
  }

  /* --------- Renderização principal --------- */
  function renderVideos() {
    const container = $('#listaVideos');
    const containerSeries = $('#containerSeries');
    const semResultados = $('#semResultados');
    const contador = $('#contadorResultados');
    const tituloLista = $('#tituloListaVideos');
    if (!container) return;

    container.setAttribute('aria-busy', 'false');

    const modoLivros = state.categoriaAtual === 'livros';

    if (modoLivros) {
      // Modo "Livros" — renderiza seções por série
      container.hidden = true;
      container.replaceChildren();
      if (semResultados) semResultados.hidden = true;
      if (containerSeries) {
        containerSeries.hidden = false;
        renderSeries(containerSeries);
      }
      if (tituloLista) setText(tituloLista, 'Livros de Espiritualidade');
      const totalLivros = state.videos.filter((v) => v.categoria === 'livros' && matchBusca(v)).length;
      if (contador) setText(contador, `(${totalLivros} vídeo${totalLivros === 1 ? '' : 's'})`);
      return;
    }

    // Modo normal (grid simples)
    if (containerSeries) {
      containerSeries.hidden = true;
      containerSeries.replaceChildren();
    }
    container.hidden = false;

    const filtrados = aplicarFiltros();
    container.replaceChildren();

    if (filtrados.length === 0) {
      if (semResultados) semResultados.hidden = false;
      if (contador) setText(contador, '(0 vídeos)');
    } else {
      if (semResultados) semResultados.hidden = true;
      const frag = document.createDocumentFragment();
      filtrados.forEach((v) => frag.appendChild(criarCard(v)));
      container.appendChild(frag);
      const n = filtrados.length;
      if (contador) setText(contador, `(${n} vídeo${n === 1 ? '' : 's'})`);
    }

    if (tituloLista) {
      if (state.categoriaAtual === 'todas') {
        setText(tituloLista, state.termoBusca ? 'Resultados da busca' : 'Todos os vídeos');
      } else {
        const cat = state.categorias.find((c) => c.id === state.categoriaAtual);
        setText(tituloLista, cat ? cat.nome : 'Vídeos');
      }
    }
  }

  function renderSeries(container) {
    container.replaceChildren();

    if (state.series.length === 0) {
      const aviso = document.createElement('p');
      aviso.className = 'empty-msg';
      aviso.textContent = 'Nenhuma série cadastrada ainda.';
      container.appendChild(aviso);
      return;
    }

    // Intro do modo "séries em sequência"
    const intro = document.createElement('div');
    intro.className = 'livros-intro';
    const introH = document.createElement('h3');
    introH.textContent = 'Séries em sequência';
    intro.appendChild(introH);
    const introP = document.createElement('p');
    introP.textContent =
      'Episódios organizados na ordem original. Cada série aponta para a playlist oficial completa no YouTube.';
    intro.appendChild(introP);
    container.appendChild(intro);

    state.series.forEach((serie) => {
      const videosDaSerie = state.videos
        .filter((v) => v.categoria === 'livros' && v.serie === serie.id && matchBusca(v))
        .sort((a, b) => a.ordem - b.ordem);

      // Mesmo sem vídeos da série após filtro, mostramos o cabeçalho
      // quando não há busca, para dar continuidade visual.
      if (state.termoBusca && videosDaSerie.length === 0) return;

      const secao = document.createElement('section');
      secao.className = 'serie-secao';
      secao.setAttribute('data-serie-id', serie.id);
      if (serie.cor) secao.style.setProperty('--serie-cor', serie.cor);

      // Cabeçalho da série (capa + meta)
      const head = document.createElement('div');
      head.className = 'serie-head';

      const capa = document.createElement('div');
      capa.className = 'serie-capa';
      capa.setAttribute('aria-hidden', 'true');
      capa.textContent = serie.capa_emoji || '📘';
      head.appendChild(capa);

      const meta = document.createElement('div');
      meta.className = 'serie-meta';

      const ordemBadge = document.createElement('span');
      ordemBadge.className = 'serie-ordem';
      ordemBadge.textContent = `Livro ${serie.livro_ordem}`;
      meta.appendChild(ordemBadge);

      const nome = document.createElement('h3');
      nome.className = 'serie-nome';
      nome.textContent = serie.nome;
      meta.appendChild(nome);

      if (serie.autor) {
        const aut = document.createElement('p');
        aut.className = 'serie-autor';
        aut.textContent = serie.autor;
        meta.appendChild(aut);
      }
      if (serie.descricao) {
        const desc = document.createElement('p');
        desc.className = 'serie-descricao';
        desc.textContent = serie.descricao;
        meta.appendChild(desc);
      }

      const acoes = document.createElement('div');
      acoes.className = 'serie-acoes';

      if (serie.playlistUrl) {
        const link = document.createElement('a');
        link.href = serie.playlistUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'btn btn-secondary btn-sm';
        link.textContent = 'Ver playlist completa ↗';
        acoes.appendChild(link);
      }
      meta.appendChild(acoes);

      head.appendChild(meta);
      secao.appendChild(head);

      // Lista de episódios
      if (videosDaSerie.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'serie-vazia';
        vazio.textContent = 'Nenhum episódio cadastrado localmente. Acesse a playlist acima para assistir no YouTube.';
        secao.appendChild(vazio);
      } else {
        const grid = document.createElement('div');
        grid.className = 'video-grid serie-grid';
        videosDaSerie.forEach((v) =>
          grid.appendChild(criarCard(v, { showOrdem: true, showCapitulo: true, hideCategoria: true }))
        );
        secao.appendChild(grid);
      }

      container.appendChild(secao);
    });
  }

  function matchBusca(video) {
    const termo = normalizar(state.termoBusca);
    if (!termo) return true;
    const alvo = normalizar(
      `${video.titulo} ${video.canal} ${video.categoria} ${video.capitulo || ''} ${video.serie || ''}`
    );
    return alvo.includes(termo);
  }

  function aplicarFiltros() {
    return state.videos.filter((v) => {
      if (state.categoriaAtual !== 'todas' && v.categoria !== state.categoriaAtual) {
        return false;
      }
      return matchBusca(v);
    });
  }

  /* --------- Categorias --------- */
  function atualizarContagens() {
    const totalPorCat = { todas: state.videos.length };
    state.videos.forEach((v) => {
      totalPorCat[v.categoria] = (totalPorCat[v.categoria] || 0) + 1;
    });
    $$('.cat-contagem').forEach((el) => {
      const chave = el.getAttribute('data-count');
      setText(el, totalPorCat[chave] || 0);
    });
  }

  function initCategorias() {
    $$('.cat-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-categoria') || 'todas';
        state.categoriaAtual = cat;
        $$('.cat-card').forEach((b) => {
          b.setAttribute(
            'aria-pressed',
            b.getAttribute('data-categoria') === cat ? 'true' : 'false'
          );
        });
        renderVideos();
        const alvo = cat === 'livros' ? $('#containerSeries') : $('#listaVideos');
        if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* --------- Busca --------- */
  function initBusca() {
    const input = $('#campoBusca');
    const limpar = $('#limparBusca');
    if (!input) return;

    const handler = debounce(() => {
      state.termoBusca = input.value.trim();
      if (limpar) limpar.hidden = state.termoBusca.length === 0;
      renderVideos();
    }, 120);

    input.addEventListener('input', handler);
    input.addEventListener('search', handler);

    if (limpar) {
      limpar.addEventListener('click', () => {
        input.value = '';
        state.termoBusca = '';
        limpar.hidden = true;
        renderVideos();
        input.focus();
      });
    }
  }

  /* --------- Player (modal) --------- */
  let lastFocused = null;

  function abrirPlayer(videoId) {
    const video = state.videos.find((v) => v.id === videoId);
    if (!video) return;
    state.videoAtual = video;

    const modal = $('#modalPlayer');
    const titulo = $('#modalTitulo');
    const canalLink = $('#modalCanal');
    const desc = $('#modalDescricao');
    const wrapper = $('#playerWrapper');
    const abrirYT = $('#btnAbrirYoutube');
    const toast = $('#playerToast');

    if (!modal || !wrapper) return;

    setText(titulo, video.titulo);
    setText(desc, video.descricao);

    if (canalLink) {
      canalLink.textContent = video.canal;
      canalLink.href = video.canalUrl || `https://www.youtube.com/results?search_query=${encodeURIComponent(video.canal)}`;
    }
    if (abrirYT) {
      abrirYT.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.youtubeId)}`;
    }
    if (toast) {
      toast.hidden = true;
      setText(toast, '');
    }

    renderPlayer(video, wrapper);
    atualizarBotaoFavorito();

    lastFocused = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = modal.querySelector('.modal-close');
    if (close) close.focus();
  }

  function renderPlayer(video, wrapper) {
    wrapper.replaceChildren();
    const podeEmbed = window.LGPD && window.LGPD.canEmbed();

    if (podeEmbed) {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?rel=0&modestbranding=1`;
      iframe.title = `Player do YouTube: ${video.titulo}`;
      iframe.setAttribute('loading', 'lazy');
      iframe.setAttribute('allow', 'accelerometer; encrypted-media; picture-in-picture; fullscreen');
      iframe.setAttribute('allowfullscreen', '');
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups');
      iframe.addEventListener('error', () => mostrarFallback(video, wrapper));
      wrapper.appendChild(iframe);
    } else {
      mostrarFallback(video, wrapper);
    }
  }

  function mostrarFallback(video, wrapper) {
    wrapper.replaceChildren();
    const box = document.createElement('div');
    box.className = 'fallback-thumb';
    box.style.backgroundImage = `url("https://img.youtube.com/vi/${encodeURIComponent(video.youtubeId)}/hqdefault.jpg")`;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `Miniatura: ${video.titulo}. Clique no botão abaixo para assistir no YouTube.`);

    const link = document.createElement('a');
    link.className = 'fallback-cta';
    link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.youtubeId)}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '▶  Assistir no YouTube';
    box.appendChild(link);
    wrapper.appendChild(box);
  }

  function fecharPlayer() {
    const modal = $('#modalPlayer');
    const wrapper = $('#playerWrapper');
    if (!modal) return;
    modal.hidden = true;
    if (wrapper) wrapper.replaceChildren();
    document.body.style.overflow = '';
    state.videoAtual = null;
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  function initPlayer() {
    const modal = $('#modalPlayer');
    if (!modal) return;

    $$('[data-close-modal]', modal).forEach((el) => {
      el.addEventListener('click', fecharPlayer);
    });
    document.addEventListener('keydown', (e) => {
      if (!modal.hidden && e.key === 'Escape') fecharPlayer();
    });

    const btnFav = $('#btnFavoritar');
    if (btnFav) {
      btnFav.addEventListener('click', () => {
        if (!state.videoAtual) return;
        const ativou = window.Favoritos.alternar(state.videoAtual.id);
        atualizarBotaoFavorito();
        renderFavoritos();
        mostrarToast(ativou ? 'Adicionado aos favoritos ♥' : 'Removido dos favoritos');
      });
    }

    const btnShare = $('#btnCompartilhar');
    if (btnShare) {
      btnShare.addEventListener('click', async () => {
        if (!state.videoAtual) return;
        const url = `https://www.youtube.com/watch?v=${encodeURIComponent(state.videoAtual.youtubeId)}`;
        const shareData = {
          title: state.videoAtual.titulo,
          text: `${state.videoAtual.titulo} — ${state.videoAtual.canal}`,
          url,
        };
        try {
          if (navigator.share) {
            await navigator.share(shareData);
            mostrarToast('Compartilhado!');
            return;
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
        try {
          await navigator.clipboard.writeText(url);
          mostrarToast('Link copiado para a área de transferência');
        } catch (_) {
          mostrarToast('Não foi possível compartilhar. Copie o link manualmente.');
        }
      });
    }

    document.addEventListener('lgpd:change', () => {
      if (!modal.hidden && state.videoAtual) {
        renderPlayer(state.videoAtual, $('#playerWrapper'));
      }
    });
  }

  function atualizarBotaoFavorito() {
    const btn = $('#btnFavoritar');
    if (!btn || !state.videoAtual) return;
    const ehFav = window.Favoritos.existe(state.videoAtual.id);
    btn.setAttribute('aria-pressed', ehFav ? 'true' : 'false');
    const icon = btn.querySelector('.fav-icon');
    const label = btn.querySelector('.fav-label');
    if (icon) icon.textContent = ehFav ? '♥' : '♡';
    if (label) label.textContent = ehFav ? 'Favoritado' : 'Favoritar';
  }

  function mostrarToast(msg) {
    const toast = $('#playerToast');
    if (!toast) return;
    setText(toast, msg);
    toast.hidden = false;
    clearTimeout(mostrarToast._t);
    mostrarToast._t = setTimeout(() => { toast.hidden = true; }, 2400);
  }

  /* --------- Favoritos (lista) --------- */
  function renderFavoritos() {
    const lista = $('#listaFavoritos');
    const vazio = $('#semFavoritos');
    const contador = $('#contadorFavoritos');
    const btnLimpar = $('#limparFavoritos');
    if (!lista) return;

    const ids = window.Favoritos.listar();
    const favs = ids
      .map((id) => state.videos.find((v) => v.id === id))
      .filter(Boolean);

    lista.replaceChildren();
    if (favs.length === 0) {
      if (vazio) vazio.hidden = false;
      if (btnLimpar) btnLimpar.hidden = true;
      if (contador) setText(contador, '(0)');
      return;
    }

    if (vazio) vazio.hidden = true;
    if (btnLimpar) btnLimpar.hidden = false;
    if (contador) setText(contador, `(${favs.length})`);

    const frag = document.createDocumentFragment();
    favs.forEach((v) => frag.appendChild(criarCard(v)));
    lista.appendChild(frag);
  }

  function initFavoritos() {
    const btn = $('#limparFavoritos');
    if (btn) {
      btn.addEventListener('click', () => {
        const ok = window.confirm('Tem certeza que deseja remover todos os favoritos?');
        if (ok) {
          window.Favoritos.limpar();
          renderFavoritos();
          atualizarBotaoFavorito();
        }
      });
    }
    document.addEventListener('favoritos:change', () => {
      renderFavoritos();
      atualizarBotaoFavorito();
    });
  }

  /* --------- Início --------- */
  async function init() {
    initTema();

    if (!$('#listaVideos')) return;

    const { videos, categorias, series } = await carregarCatalogo();
    state.videos = videos;
    state.categorias = categorias;
    state.series = series || [];

    atualizarContagens();
    initCategorias();
    initBusca();
    initPlayer();
    initFavoritos();

    renderVideos();
    renderFavoritos();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
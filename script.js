(() => {
  'use strict';

  /* ── Config ── */
  const API   = 'https://pokeapi.co/api/v2/pokemon';
  const TOTAL = 1025;

  const IMG = id =>
    id <= 649
      ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`
      : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

  const TYPE_PT = {
    normal: 'Normal', fire: 'Fogo', water: 'Água', electric: 'Elétrico',
    grass: 'Planta', ice: 'Gelo', fighting: 'Lutador', poison: 'Veneno',
    ground: 'Terra', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto',
    rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio',
    steel: 'Aço', fairy: 'Fada',
  };

  const STAT_SHORT = {
    hp: 'HP', attack: 'ATK', defense: 'DEF',
    'special-attack': 'SpA', 'special-defense': 'SpD', speed: 'SPD',
  };

  const FEATURED_IDS = [6, 25, 150, 149, 131, 94];

  const TYPE_GRADIENT = {
    normal:   ['#9da0aa','#c4c4c4'], fire:     ['#fd7d24','#ffb347'],
    water:    ['#4a90d9','#74b9ff'], electric: ['#eed535','#fff176'],
    grass:    ['#62b957','#a8e063'], ice:      ['#73cec0','#b2f5ea'],
    fighting: ['#d04164','#e17055'], poison:   ['#a864c7','#d4a5e5'],
    ground:   ['#d97845','#e8a87c'], flying:   ['#748fc9','#a29bfe'],
    psychic:  ['#f66f71','#fd79a8'], bug:      ['#91c12f','#badc58'],
    rock:     ['#c5b78c','#dfe6e9'], ghost:    ['#5269ad','#a29bfe'],
    dragon:   ['#0b6dc3','#74b9ff'], dark:     ['#595761','#888'],
    steel:    ['#578fa4','#81ecec'], fairy:    ['#ed6ec7','#fd79a8'],
  };

  /* ── State ── */
  let allPokemon    = [];
  let filteredList  = [];
  let currentFilter = 'all';
  let currentSearch = '';
  let modalIndex    = -1;
  let modalList     = [];
  let searchDebounce;

  /* ── DOM ── */
  const $ = id => document.getElementById(id);

  const dom = {
    featuredGrid: $('featuredGrid'),
    grid:         $('pokemonGrid'),
    loader:       $('loader'),
    typeFilters:  $('typeFilters'),
    overlay:      $('modalOverlay'),
    modalClose:   $('modalClose'),
    modalPrev:    $('modalPrev'),
    modalNext:    $('modalNext'),
    modalHeader:  $('modalHeader'),
    modalId:      $('modalId'),
    modalName:    $('modalName'),
    modalImg:     $('modalImg'),
    modalTypes:   $('modalTypes'),
    modalInfo:    $('modalInfo'),
    modalStats:   $('modalStats'),
    modalTotal:   $('modalTotal'),
    scrollTop:    $('scrollTop'),
    searchInput:  $('searchInput'),
    searchClear:  $('searchClear'),
    searchResults:$('searchResults'),
    resultsText:  $('resultsText'),
    resultsInfo:  $('resultsInfo'),
    featured:     $('featured'),
  };

  /* ── Init ── */
  async function init() {
    buildTypeButtons();
    await loadAll();
    dom.loader.classList.add('hidden');
    filteredList = [...allPokemon];
    renderFeatured();
    renderGrid();
    bindEvents();
    updateResultsInfo();
  }

  /* ── Load Data ── */
  async function loadAll() {
    try {
      const res  = await fetch(`${API}?limit=${TOTAL}&offset=0`);
      const data = await res.json();

      for (let i = 0; i < data.results.length; i += 30) {
        const chunk = data.results.slice(i, i + 30);
        const batch = await Promise.all(chunk.map(p => fetch(p.url).then(r => r.json())));
        allPokemon.push(...batch.map(format));
      }

      allPokemon.sort((a, b) => a.id - b.id);
    } catch {
      dom.loader.innerHTML = '<p style="color:var(--accent)">Erro ao carregar. Recarregue a página.</p>';
    }
  }

  function format(d) {
    return {
      id:      d.id,
      name:    d.name,
      types:   d.types.map(t => t.type.name),
      img:     IMG(d.id),
      height:  d.height,
      weight:  d.weight,
      baseExp: d.base_experience,
      stats:   d.stats.map(s => ({ name: s.stat.name, val: s.base_stat })),
    };
  }

  /* ── Search ── */
  function handleSearch(query) {
    currentSearch = query.trim().toLowerCase();
    dom.searchClear.classList.toggle('hidden', !currentSearch);
    currentSearch ? showSearchSuggestions(currentSearch) : hideSearchSuggestions();
    applyFilters();
  }

  function showSearchSuggestions(query) {
    const matches = allPokemon.filter(p => {
      const id3 = String(p.id).padStart(3, '0');
      return p.name.includes(query) || id3.includes(query) || String(p.id) === query;
    }).slice(0, 8);

    if (!matches.length) {
      dom.searchResults.innerHTML = '<div class="search-results__empty">Nenhum Pokémon encontrado 😢</div>';
      dom.searchResults.classList.add('visible');
      return;
    }

    dom.searchResults.innerHTML = matches.map(p => {
      const [c1]     = TYPE_GRADIENT[p.types[0]] || TYPE_GRADIENT.normal;
      const id3      = `#${String(p.id).padStart(3, '0')}`;
      const globalIdx = allPokemon.findIndex(pk => pk.id === p.id);

      return `
        <div class="search-results__item" data-idx="${globalIdx}">
          <div class="search-results__img-wrap" style="background:${c1}22">
            <img src="${p.img}" alt="${p.name}" loading="lazy">
          </div>
          <div class="search-results__info">
            <span class="search-results__name">${highlight(p.name, query)}</span>
            <span class="search-results__id">${id3}</span>
          </div>
          <div class="search-results__types">
            ${p.types.map(t => `<span class="type-badge type-badge--${t}" style="font-size:.6rem;padding:2px 8px">${TYPE_PT[t]||t}</span>`).join('')}
          </div>
        </div>`;
    }).join('');

    dom.searchResults.classList.add('visible');
    dom.searchResults.querySelectorAll('.search-results__item').forEach(el => {
      el.addEventListener('click', () => {
        hideSearchSuggestions();
        openModal(+el.dataset.idx, allPokemon);
      });
    });
  }

  function highlight(text, query) {
    const i = text.indexOf(query);
    if (i === -1) return text;
    return `${text.slice(0, i)}<mark>${text.slice(i, i + query.length)}</mark>${text.slice(i + query.length)}`;
  }

  function hideSearchSuggestions() {
    dom.searchResults.classList.remove('visible');
    dom.searchResults.innerHTML = '';
  }

  function clearSearch() {
    dom.searchInput.value = '';
    currentSearch = '';
    dom.searchClear.classList.add('hidden');
    hideSearchSuggestions();
    applyFilters();
    dom.searchInput.focus();
  }

  /* ── Filters ── */
  function applyFilters() {
    let list = [...allPokemon];
    if (currentFilter !== 'all') list = list.filter(p => p.types.includes(currentFilter));
    if (currentSearch) {
      list = list.filter(p => {
        const id3 = String(p.id).padStart(3, '0');
        return p.name.includes(currentSearch) || id3.includes(currentSearch) || String(p.id) === currentSearch;
      });
    }
    filteredList = list;
    dom.featured.style.display = currentSearch ? 'none' : '';
    renderGrid();
    updateResultsInfo();
  }

  function updateResultsInfo() {
    if (!currentSearch && currentFilter === 'all') {
      dom.resultsInfo.style.display = 'none';
      return;
    }
    dom.resultsInfo.style.display = 'block';
    const parts = [];
    if (currentSearch)          parts.push(`"${currentSearch}"`);
    if (currentFilter !== 'all') parts.push(`tipo ${TYPE_PT[currentFilter] || currentFilter}`);
    const n    = filteredList.length;
    const noun = n === 1 ? 'Pokémon encontrado' : 'Pokémon encontrados';
    dom.resultsText.innerHTML = `<strong>${n}</strong> ${noun}${parts.length ? ' para ' + parts.join(' + ') : ''}`;
  }

  /* ── Render Featured ── */
  function renderFeatured() {
    const list = FEATURED_IDS.map(id => allPokemon.find(p => p.id === id)).filter(Boolean);

    dom.featuredGrid.innerHTML = list.map(p => {
      const [c1, c2]  = TYPE_GRADIENT[p.types[0]] || TYPE_GRADIENT.normal;
      const globalIdx = allPokemon.findIndex(pk => pk.id === p.id);
      return `
        <div class="featured-card" data-idx="${globalIdx}"
             style="background:linear-gradient(135deg,${c1}dd,${c2}88)">
          <img class="featured-card__img" src="${p.img}" alt="${p.name}" loading="lazy">
          <div class="featured-card__info">
            <span class="featured-card__id">#${String(p.id).padStart(3,'0')}</span>
            <h3 class="featured-card__name">${p.name}</h3>
            <div class="featured-card__types">
              ${p.types.map(t => `<span class="type-badge type-badge--${t}">${TYPE_PT[t]||t}</span>`).join('')}
            </div>
          </div>
        </div>`;
    }).join('');

    dom.featuredGrid.querySelectorAll('.featured-card').forEach(card => {
      card.addEventListener('click', () => openModal(+card.dataset.idx, allPokemon));
    });
  }

  /* ── Render Grid ── */
  function renderGrid() {
    dom.grid.innerHTML = '';

    if (!filteredList.length) {
      dom.grid.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">🔍</div>
          <p class="empty-state__text">Nenhum Pokémon encontrado</p>
          <p class="empty-state__sub">Tente buscar por outro nome ou número</p>
        </div>`;
      return;
    }

    const frag = document.createDocumentFragment();

    filteredList.forEach((p, i) => {
      const card = document.createElement('div');
      card.className = 'poke-card';
      card.dataset.type = p.types[0];
      card.style.animationDelay = `${(i % 40) * .03}s`;
      card.style.background = (TYPE_GRADIENT[p.types[0]] || TYPE_GRADIENT.normal)[0];

      card.innerHTML = `
        <span class="poke-card__id">#${String(p.id).padStart(3,'0')}</span>
        <div class="poke-card__img-wrap">
          <img class="poke-card__img" src="${p.img}" alt="${p.name}" loading="lazy">
        </div>
        <span class="poke-card__name">${p.name}</span>
        <div class="poke-card__types">
          ${p.types.map(t => `<span class="type-badge type-badge--${t}">${TYPE_PT[t]||t}</span>`).join('')}
        </div>`;

      card.addEventListener('click', () => openModal(i, filteredList));
      frag.appendChild(card);
    });

    dom.grid.appendChild(frag);
  }

  /* ── Type Buttons ── */
  function buildTypeButtons() {
    Object.keys(TYPE_PT).forEach(type => {
      const btn = document.createElement('button');
      btn.className = 'type-btn';
      btn.dataset.type = type;
      btn.textContent = TYPE_PT[type];
      dom.typeFilters.appendChild(btn);
    });
  }

  function filterByType(type) {
    currentFilter = type;
    dom.typeFilters.querySelectorAll('.type-btn').forEach(btn => {
      btn.classList.toggle('type-btn--active', btn.dataset.type === type);
    });
    applyFilters();
  }

  /* ── Modal ── */
  function openModal(idx, list) {
    modalList  = list;
    modalIndex = idx;
    renderModal(list[idx]);
    dom.overlay.classList.add('modal-overlay--open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    dom.overlay.classList.remove('modal-overlay--open');
    document.body.style.overflow = '';
  }

  function navModal(dir) {
    modalIndex = (modalIndex + dir + modalList.length) % modalList.length;
    renderModal(modalList[modalIndex]);
  }

  function renderModal(p) {
    const [c1, c2] = TYPE_GRADIENT[p.types[0]] || TYPE_GRADIENT.normal;

    dom.modalHeader.style.background = `linear-gradient(135deg,${c1},${c2})`;
    dom.modalId.textContent   = `#${String(p.id).padStart(3,'0')}`;
    dom.modalName.textContent = p.name;
    dom.modalImg.src          = p.img;

    dom.modalTypes.innerHTML = p.types
      .map(t => `<span class="type-badge type-badge--${t}">${TYPE_PT[t]||t}</span>`)
      .join('');

    dom.modalInfo.innerHTML = `
      <div class="info-box"><div class="info-box__val">${(p.height/10).toFixed(1)} m</div><div class="info-box__label">Altura</div></div>
      <div class="info-box"><div class="info-box__val">${(p.weight/10).toFixed(1)} kg</div><div class="info-box__label">Peso</div></div>
      <div class="info-box"><div class="info-box__val">${p.baseExp||'—'}</div><div class="info-box__label">Exp. Base</div></div>`;

    const total = p.stats.reduce((s, st) => s + st.val, 0);

    dom.modalStats.innerHTML = p.stats.map(st => `
      <div class="stat-row">
        <span class="stat-row__name">${STAT_SHORT[st.name]||st.name}</span>
        <span class="stat-row__val">${st.val}</span>
        <div class="stat-row__bar">
          <div class="stat-row__fill stat-row__fill--${st.name}" data-w="${(st.val/255)*100}"></div>
        </div>
      </div>`).join('');

    dom.modalTotal.textContent = total;

    requestAnimationFrame(() => {
      dom.modalStats.querySelectorAll('.stat-row__fill').forEach(bar => {
        bar.style.width = bar.dataset.w + '%';
      });
    });
  }

  /* ── Events ── */
  function bindEvents() {
    // Type filter
    dom.typeFilters.addEventListener('click', e => {
      const btn = e.target.closest('.type-btn');
      if (!btn) return;
      filterByType(btn.dataset.type);
      window.scrollTo({ top: document.querySelector('.main-section').offsetTop - 20, behavior: 'smooth' });
    });

    // Search
    dom.searchInput.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => handleSearch(dom.searchInput.value), 150);
    });

    dom.searchClear.addEventListener('click', clearSearch);

    dom.searchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter')  { hideSearchSuggestions(); dom.searchInput.blur(); }
      if (e.key === 'Escape') { currentSearch ? clearSearch() : dom.searchInput.blur(); }
    });

    document.addEventListener('click', e => {
      if (!e.target.closest('.search-bar')) hideSearchSuggestions();
    });

    // Keyboard shortcut: Ctrl+K or /
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey && e.key === 'k') || (e.key === '/' && !e.target.closest('input'))) {
        e.preventDefault();
        dom.searchInput.focus();
        dom.searchInput.select();
      }
    });

    // Modal
    dom.modalClose.addEventListener('click', closeModal);
    dom.overlay.addEventListener('click', e => { if (e.target === dom.overlay) closeModal(); });
    dom.modalPrev.addEventListener('click', () => navModal(-1));
    dom.modalNext.addEventListener('click', () => navModal(1));

    document.addEventListener('keydown', e => {
      if (!dom.overlay.classList.contains('modal-overlay--open')) return;
      if (e.key === 'Escape')     closeModal();
      if (e.key === 'ArrowLeft')  navModal(-1);
      if (e.key === 'ArrowRight') navModal(1);
    });

    // Scroll top
    window.addEventListener('scroll', () => {
      dom.scrollTop.classList.toggle('scroll-top--show', window.scrollY > 400);
    });
    dom.scrollTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ── Start ── */
  init();
})();

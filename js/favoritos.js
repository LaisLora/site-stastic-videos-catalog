/* =================================================================
   favoritos.js — Gerenciamento de favoritos em localStorage
   Armazena apenas os IDs dos vídeos. A renderização é feita pelo
   app.js a partir do catálogo em data/videos.json.
   ================================================================= */
(function () {
  'use strict';

  const STORAGE_KEY = 'psm_favoritos_v1';
  const MAX_ITENS = 500; // sanidade

  const Favoritos = {
    /** @returns {string[]} lista de IDs */
    listar() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const data = JSON.parse(raw);
        if (!Array.isArray(data)) return [];
        // filtra somente strings curtas (defesa contra dados corrompidos)
        return data
          .filter((id) => typeof id === 'string' && id.length > 0 && id.length < 80)
          .slice(0, MAX_ITENS);
      } catch (err) {
        return [];
      }
    },

    /** @param {string} id */
    existe(id) {
      return this.listar().includes(String(id));
    },

    /** @param {string} id */
    adicionar(id) {
      if (!id || typeof id !== 'string') return false;
      const lista = this.listar();
      if (lista.includes(id)) return false;
      lista.unshift(id);
      this._save(lista);
      return true;
    },

    /** @param {string} id */
    remover(id) {
      const lista = this.listar().filter((x) => x !== id);
      this._save(lista);
    },

    /** @param {string} id */
    alternar(id) {
      if (this.existe(id)) {
        this.remover(id);
        return false;
      }
      this.adicionar(id);
      return true;
    },

    limpar() {
      this._save([]);
    },

    _save(lista) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lista.slice(0, MAX_ITENS)));
        document.dispatchEvent(
          new CustomEvent('favoritos:change', { detail: { total: lista.length } })
        );
      } catch (err) {
        // storage cheio ou bloqueado — falha silenciosa
      }
    },
  };

  window.Favoritos = Favoritos;
})();

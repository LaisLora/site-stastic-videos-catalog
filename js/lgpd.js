/* =================================================================
   lgpd.js — Consentimento LGPD para embeds do YouTube
   Estado é salvo em localStorage. Sem consentimento, embeds NÃO
   carregam (mostramos thumbnail + link direto para o YouTube).
   ================================================================= */
(function () {
  'use strict';

  const STORAGE_KEY = 'psm_lgpd_consent_v1';
  const VALID_STATES = ['aceito', 'recusado'];

  const LGPD = {
    /** @returns {"aceito" | "recusado" | null} */
    getConsent() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (data && VALID_STATES.includes(data.status)) {
          return data.status;
        }
        return null;
      } catch (err) {
        return null;
      }
    },

    /** @param {"aceito" | "recusado"} status */
    setConsent(status) {
      if (!VALID_STATES.includes(status)) return;
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ status, data: new Date().toISOString() })
        );
        document.documentElement.setAttribute('data-lgpd', status);
        document.dispatchEvent(
          new CustomEvent('lgpd:change', { detail: { status } })
        );
      } catch (err) {
        // Fallback: ignora falha de storage
      }
    },

    reset() {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      document.documentElement.removeAttribute('data-lgpd');
      document.dispatchEvent(new CustomEvent('lgpd:change', { detail: { status: null } }));
    },

    canEmbed() {
      return this.getConsent() === 'aceito';
    },
  };

  // API pública mínima
  window.LGPD = LGPD;

  // UI ------------------------------------------------------------
  function init() {
    const banner = document.getElementById('lgpdBanner');
    const aceitar = document.getElementById('lgpdAceitar');
    const recusar = document.getElementById('lgpdRecusar');
    const revisar = document.getElementById('revisarLgpd');

    const consent = LGPD.getConsent();
    if (consent) {
      document.documentElement.setAttribute('data-lgpd', consent);
    } else if (banner) {
      banner.hidden = false;
    }

    function fechar() {
      if (banner) banner.hidden = true;
    }

    if (aceitar) {
      aceitar.addEventListener('click', () => {
        LGPD.setConsent('aceito');
        fechar();
      });
    }
    if (recusar) {
      recusar.addEventListener('click', () => {
        LGPD.setConsent('recusado');
        fechar();
      });
    }
    if (revisar) {
      revisar.addEventListener('click', () => {
        LGPD.reset();
        if (banner) banner.hidden = false;
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

# Static Video Catalog

> Template open-source para criar um catálogo estático de vídeos do YouTube — com busca, categorias, séries, favoritos, dark mode e player integrado. **Sem framework, sem npm, sem build, sem trackers.**

Pronto para deploy em **Netlify**, **Vercel** ou **Cloudflare Pages** em menos de 1 minuto.

---

## ✨ Funcionalidades

- 🏠 **Home** com hero, busca em tempo real e cards de categoria
- 🔎 **Busca** por título, canal ou categoria — debounce de 120 ms, sem `innerHTML`
- 🗂️ **Categorias** ilimitadas, configuradas via JSON
- 📚 **Séries opcionais** — agrupa vídeos em sequência (útil para cursos, podcasts ou estudos capítulo a capítulo)
- ▶️ **Player modal** com `youtube-nocookie.com` (modo privacidade) + fallback automático para link direto
- ❤️ **Favoritos** persistidos em `localStorage`
- 🔗 **Compartilhar** via Web Share API (fallback para clipboard)
- 🌗 **Dark / light mode** respeitando `prefers-color-scheme`
- ♿ **Acessibilidade WCAG 2.1 AA**: skip link, `aria-*`, navegação por teclado, `prefers-reduced-motion`, contraste ≥ 4.5:1
- 🛡️ **LGPD/GDPR**: banner de consentimento; sem embed até o usuário aceitar
- 📱 **Responsivo** mobile-first
- 🔒 **Cabeçalhos de segurança** (CSP, HSTS, XFO, Permissions-Policy) já configurados

## 🧱 Stack

| Camada    | Tecnologia                                  |
| --------- | ------------------------------------------- |
| Markup    | HTML5 semântico                             |
| Estilo    | CSS3 com variáveis e `prefers-*` queries    |
| Script    | JavaScript vanilla (ES2019, sem build step) |
| Dados     | JSON estático (`data/videos.json`)          |
| Deploy    | Netlify / Vercel / Cloudflare Pages         |

Nenhuma dependência externa em runtime além de:
- `https://img.youtube.com/vi/...` → thumbnails dos vídeos
- `https://www.youtube-nocookie.com/embed/...` → player (somente após consentimento)

## 📁 Estrutura

```
static-video-catalog/
├── index.html              # Home
├── instrucoes.html         # Página "Como usar"
├── css/
│   └── style.css           # Variáveis CSS, tema claro/escuro, responsividade
├── js/
│   ├── app.js              # Engine: render, filtro, player, tema
│   ├── favoritos.js        # Gerenciamento de favoritos (localStorage)
│   └── lgpd.js             # Banner e estado de consentimento
├── data/
│   ├── videos.json         # SEU catálogo (vazio por padrão)
│   └── videos.example.json # Exemplo comentado para copiar
├── _headers                # Headers de segurança (Netlify / Cloudflare Pages)
├── netlify.toml            # Configuração Netlify
├── vercel.json             # Configuração Vercel
├── .gitignore
├── LICENSE
└── README.md
```

## 🚀 Quick start

```bash
git clone https://github.com/<seu-usuario>/static-video-catalog.git
cd static-video-catalog

# 1) Preencher o catálogo
cp data/videos.example.json data/videos.json
# Edite data/videos.json e troque os IDs do YouTube

# 2) Servir local (qualquer HTTP server simples)
python -m http.server 5173
# ou
npx --yes http-server . -p 5173 -c-1
```

Acesse <http://localhost:5173>.

> Funciona também abrindo `index.html` direto pelo navegador (`file://`),
> mas alguns browsers bloqueiam o `fetch` de `videos.json` nesse modo.
> Use um HTTP server local quando possível.

## 📝 Personalizando

### 1. Adicionar uma categoria

Em **`data/videos.json`**:

```json
{
  "categorias": [
    { "id": "tutoriais", "nome": "Tutoriais", "emoji": "📚" }
  ]
}
```

E em **`index.html`** (procure o comentário "Os demais cards são opcionais"):

```html
<button type="button" class="cat-card" data-categoria="tutoriais" role="listitem" aria-pressed="false">
  <span class="cat-emoji" aria-hidden="true">📚</span>
  <span class="cat-nome">Tutoriais</span>
  <span class="cat-contagem" data-count="tutoriais">0</span>
</button>
```

### 2. Adicionar um vídeo

```json
{
  "id": "tut-001",
  "titulo": "Meu vídeo",
  "youtubeId": "dQw4w9WgXcQ",
  "categoria": "tutoriais",
  "canal": "Nome do Canal",
  "canalUrl": "https://www.youtube.com/@nome-do-canal",
  "descricao": "Descrição curta.",
  "duracao": "10:00"
}
```

O `youtubeId` é o que vem depois de `?v=` na URL do YouTube.

### 3. Usar séries (opcional)

Útil quando uma categoria tem vídeos numa **ordem específica** (ex.: episódios de um curso).
Veja `data/videos.example.json` para um modelo completo. Em resumo:

1. Defina a série em `series[]` no JSON.
2. Cada vídeo da série tem `serie: "<id>"` e `ordem: <número>`.
3. Crie uma categoria (ex.: `"livros"`) e marque os vídeos com `categoria: "livros"`.
4. Quando essa categoria está ativa, os vídeos são automaticamente agrupados por série, com cabeçalho, ordenação e link para a playlist completa do YouTube.

## 🛡️ Segurança

### Cabeçalhos aplicados (Netlify / Vercel / Cloudflare Pages)

| Cabeçalho                   | Valor (resumo)                                              |
| --------------------------- | ----------------------------------------------------------- |
| Content-Security-Policy     | apenas `'self'` + `youtube-nocookie.com` (frame) + `img.youtube.com` (img) |
| X-Content-Type-Options      | `nosniff`                                                   |
| X-Frame-Options             | `DENY`                                                      |
| Referrer-Policy             | `strict-origin-when-cross-origin`                           |
| Permissions-Policy          | desativa câmera, microfone, geolocalização, pagamento, USB  |
| Strict-Transport-Security   | `max-age=31536000; includeSubDomains`                       |

### No código

- `youtube-nocookie.com` em todos os embeds
- Iframe com `sandbox`, `referrerpolicy` e `allow` mínimos
- **Nunca** usa `innerHTML` com dados externos — apenas `textContent` / `appendChild`
- Validação e sanitização do JSON antes de renderizar (`validarCatalogo()` em `js/app.js`)
- `try/catch` em toda leitura/gravação de `localStorage`
- Sem `eval`, `new Function`, `document.write` ou handlers inline

### Privacidade (LGPD / GDPR)

- Consentimento explícito antes de carregar qualquer iframe do YouTube
- Consentimento armazenado apenas no `localStorage` do navegador do usuário
- Botão "Revisar consentimento" no rodapé permite refazer a escolha
- **Sem analytics, sem pixels, sem fontes remotas**

## 🚢 Deploy

### Netlify

1. **Drag-and-drop**: arraste a pasta em <https://app.netlify.com/drop>.
2. **Via Git**: importe o repositório em <https://app.netlify.com/start>.
   - Build command: *(vazio)*
   - Publish directory: `.`

### Vercel

1. **CLI**: `npx vercel --prod` dentro da pasta.
2. **Via Git**: importe o repositório em <https://vercel.com/new>.
   - Framework Preset: **Other**
   - Build / Output / Install: *(vazio)*

### Cloudflare Pages

1. <https://pages.cloudflare.com/> → **Create project → Direct upload** → arraste a pasta.
2. O arquivo `_headers` é lido nativamente.

## ♿ Acessibilidade

- Skip link para o conteúdo principal
- `role`, `aria-label`, `aria-pressed`, `aria-live`, `aria-modal`
- Navegação completa por teclado (Tab, Enter, Esc fecha o modal)
- `prefers-reduced-motion` desliga animações
- `prefers-color-scheme` aplica tema automaticamente
- Contraste ≥ 4.5:1 em ambos os temas
- Thumbnails com `alt` descritivo e `loading="lazy"`

## ❓ FAQ

**O vídeo aparece como "indisponível" no player.**
Alguns canais desativam a opção "permitir incorporação em outros sites" no YouTube Studio. Isso é configuração do **dono do vídeo** e não pode ser contornada. O botão vermelho **"▶ Abrir no YouTube"** no player abre o vídeo original em nova aba e funciona sempre.

**Posso testar se um vídeo permite embed antes de adicioná-lo?**
Sim. Acesse:
`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json`

- `200 + JSON` → vídeo público (provavelmente embedável)
- `401` → embed bloqueado pelo dono
- `404` → vídeo removido ou privado

**Posso usar este template comercialmente?**
Sim. Licença MIT (veja `LICENSE`). Os vídeos linkados continuam pertencendo aos seus respectivos canais — este projeto apenas os referencia, não os redistribui.

## 🤝 Contribuindo

Pull requests bem-vindos. Antes de abrir, rode mentalmente o checklist:

- [ ] Sem novas dependências de runtime
- [ ] Sem `innerHTML` com dados não confiáveis
- [ ] Mantém compatibilidade com `prefers-reduced-motion` e `prefers-color-scheme`
- [ ] Funciona com JavaScript desativado pelo menos para mostrar o conteúdo estático

## 📄 Licença

[MIT](LICENSE) — use, modifique, redistribua livremente.
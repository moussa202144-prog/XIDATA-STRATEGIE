// XIDATA STRATÉGIE - Réglages par type de partie, cauris, boutique, indice, annuler,
// minuteur de tour, match nul et annonces stylées sur le plateau.
// Ce fichier s'appuie sur game.js (Mode 1) et mode2.js (Mode 2) sans les remplacer.
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const WHITE = "white";
  const BLACK = "black";
  const CONTEXTS = ["ai", "local", "online"];

  /* =====================================================
     Stockage local
     ===================================================== */
  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* ignoré */ }
  }

  /* =====================================================
     Réglages : un profil par type de partie
     (contre l'ordinateur, deux joueurs sur le même appareil, en ligne)
     ===================================================== */
  const stored = load("xidata-settings", {}) || {};
  const profiles = {};
  CONTEXTS.forEach(ctx => {
    const p = (stored.profiles && stored.profiles[ctx]) || {};
    const oldTimers = stored.timers || {}; // anciens réglages (une seule couleur pour tout)
    profiles[ctx] = {
      pawns: p.pawns || stored.pawns || "ebony",
      board: p.board || stored.board || "earth",
      timer: Number(p.timer !== undefined ? p.timer : oldTimers[ctx]) || 0,
      rules: {
        noBack: (p.rules && p.rules.noBack) || "off",
        repeat: (p.rules && p.rules.repeat) || "on",
        pieces: p.rules && Number(p.rules.pieces) === 48 ? 48 : 24 // 24 pions (plateau 5×5) ou 48 pions (plateau 7×7)
      }
    };
  });
  const settings = { profiles, tab: "ai" };
  const saveSettings = () => save("xidata-settings", { profiles: settings.profiles });

  const TIMER_OPTIONS = [
    [0, "Désactivé"],
    [60, "1 minute"],
    [90, "1 min 30"],
    [120, "2 minutes"],
    [150, "2 min 30"]
  ];

  // Règles optionnelles : "pas de retour arrière" pour les pions (les rois restent libres au Mode 1)
  const RULE_OPTIONS = [
    ["off", "Désactivée (les pions peuvent reculer)"],
    ["moves", "Pas de retour arrière (déplacements)"],
    ["all", "Pas de retour arrière (déplacements et captures)"]
  ];

  const PIECE_OPTIONS = [
    [24, "24 pions · plateau 5×5 (12 par joueur)"],
    [48, "48 pions · plateau 7×7 (24 par joueur)"]
  ];

  const REPEAT_OPTIONS = [
    ["on", "Pion immobilisé s'il répète le même mouvement"],
    ["off", "Désactivée"]
  ];

  // Couleurs des pions : b = pions noirs, w = pions blancs (3 teintes : clair, moyen, foncé)
  const PAWNS = {
    ebony:   { name: "Ébène & Ivoire", b: ["#7a5238", "#2a170b", "#0b0603"], w: ["#fffaf0", "#eadbb6", "#b99d68"], ringB: "#e0a030", ringW: "#c4532a", edgeB: "#0b0603", edgeW: "#8f7440" },
    redgold: { name: "Rouge & Or",     b: ["#e0675a", "#a3261b", "#4d0f0a"], w: ["#fff1b0", "#f2c14e", "#b8860b"], ringB: "#f6d37a", ringW: "#8a2b12", edgeB: "#3a0b07", edgeW: "#7a5a0a" },
    blue:    { name: "Bleu & Ivoire",  b: ["#6c8fd6", "#1f3a78", "#0a1630"], w: ["#fffaf0", "#eadbb6", "#b99d68"], ringB: "#e8d9a6", ringW: "#1f3a78", edgeB: "#07101f", edgeW: "#8f7440" },
    green:   { name: "Vert & Jaune",   b: ["#7fd08a", "#1f7a3a", "#0b3a1a"], w: ["#fff7b0", "#f4d03f", "#b8941f"], ringB: "#f2e08a", ringW: "#1f7a3a", edgeB: "#072412", edgeW: "#7a6210" },
    silver:  { name: "Noir & Argent",  b: ["#5a5a5a", "#1d1d1d", "#050505"], w: ["#ffffff", "#e0e6ea", "#9aa6ad"], ringB: "#cfd8dc", ringW: "#455a64", edgeB: "#000000", edgeW: "#6b7780" }
  };

  // Couleurs du plateau
  const BOARDS = {
    earth:   { name: "Terre",   base: "#8c5832", hi: "rgba(190,120,70,.55)", lo: "rgba(90,50,25,.5)",  border: "#5a3519", hole1: "#3d2312", hole2: "#24130a", rim: "rgba(222,165,110,.35)" },
    savanna: { name: "Savane",  base: "#c9a15a", hi: "rgba(240,210,140,.6)", lo: "rgba(150,110,50,.5)", border: "#8a6a2e", hole1: "#6b4a1c", hole2: "#3f2a0e", rim: "rgba(255,235,180,.4)" },
    clay:    { name: "Argile",  base: "#a8442a", hi: "rgba(220,120,80,.55)", lo: "rgba(90,30,15,.5)",  border: "#5e1f10", hole1: "#4a1a0c", hole2: "#2a0e06", rim: "rgba(240,160,130,.35)" },
    forest:  { name: "Forêt",   base: "#3f6b3a", hi: "rgba(110,160,90,.5)",  lo: "rgba(20,45,20,.55)", border: "#1f3d1c", hole1: "#1c3319", hole2: "#0d1c0c", rim: "rgba(170,220,140,.3)" },
    night:   { name: "Nuit",    base: "#26303f", hi: "rgba(80,100,130,.5)",  lo: "rgba(10,14,22,.6)",  border: "#0f141c", hole1: "#0e1218", hole2: "#06080c", rim: "rgba(150,180,220,.25)" }
  };

  let themedCtx = null;
  function applyTheme(ctx) {
    const profile = profiles[ctx] || profiles.ai;
    const p = PAWNS[profile.pawns] || PAWNS.ebony;
    const b = BOARDS[profile.board] || BOARDS.earth;
    const s = document.body.style;
    s.setProperty("--pb1", p.b[0]); s.setProperty("--pb2", p.b[1]); s.setProperty("--pb3", p.b[2]);
    s.setProperty("--pw1", p.w[0]); s.setProperty("--pw2", p.w[1]); s.setProperty("--pw3", p.w[2]);
    s.setProperty("--ringb", p.ringB); s.setProperty("--ringw", p.ringW);
    s.setProperty("--edgeb", p.edgeB); s.setProperty("--edgew", p.edgeW);
    s.setProperty("--bd1", b.base); s.setProperty("--bd2", b.hi); s.setProperty("--bd3", b.lo);
    s.setProperty("--bdborder", b.border);
    s.setProperty("--hole1", b.hole1); s.setProperty("--hole2", b.hole2); s.setProperty("--holerim", b.rim);
    themedCtx = ctx;
  }

  /* =====================================================
     Cauris (monnaie du jeu)
     ===================================================== */
  const COST = { hint: 10, undo: 40 };
  const REWARD = { easy: 10, medium: 25, hard: 50 };
  const DAILY_BONUS = 30;

  let coins = Number(load("xidata-coins", 100));
  if (!Number.isFinite(coins) || coins < 0) coins = 100;

  function setCoins(value) {
    coins = Math.max(0, Math.round(value));
    save("xidata-coins", coins);
    refreshCoins();
  }
  const addCoins = amount => setCoins(coins + amount);
  // Cauris achetés : gardés par le serveur (voir wallet.js)
  const walletPurchased = () => (window.xidataWallet ? Number(window.xidataWallet.purchased()) || 0 : 0);
  const totalCoins = () => coins + walletPurchased();
  function refreshCoins() {
    $$(".coin-value").forEach(el => { el.textContent = String(totalCoins()); });
    const bought = $("#shopPurchased");
    if (bought) {
      const n = walletPurchased();
      bought.hidden = n <= 0;
      bought.textContent = "dont " + n + " cauris achetés";
    }
  }

  // Paie avec les cauris gagnés d'abord (immédiat), sinon avec les cauris achetés (via le serveur)
  function charge(cost, onPaid) {
    if (coins >= cost) {
      setCoins(coins - cost);
      onPaid();
      return;
    }
    const wallet = window.xidataWallet;
    if (wallet && wallet.purchased() >= cost) {
      wallet.spend(cost)
        .then(ok => { if (ok) onPaid(); else toast("Paiement refusé : réessaie."); })
        .catch(() => toast("Connexion impossible : réessaie."));
      return;
    }
    toast("Pas assez de cauris {c}");
  }

  /* =====================================================
     Message temporaire ("{c}" est remplacé par un cauri dessiné)
     ===================================================== */
  let toastTimer = null;
  function makeCowrie() {
    const shell = document.createElement("span");
    shell.className = "cowrie";
    shell.setAttribute("aria-hidden", "true");
    return shell;
  }
  function toast(text) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = "";
    const parts = text.split("{c}");
    parts.forEach((part, i) => {
      if (part) el.appendChild(document.createTextNode(part));
      if (i < parts.length - 1) el.appendChild(makeCowrie());
    });
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* =====================================================
     Boutique de cauris
     ===================================================== */
  // Les achats en argent réel passent par le serveur (functions/) : voir wallet.js
  const PACKS = [
    { id: "small",  name: "Poignée de cauris", amount: 100,  price: "0,99 €", shells: 1 },
    { id: "medium", name: "Sac de cauris",     amount: 550,  price: "3,99 €", shells: 2, tag: "Populaire" },
    { id: "large",  name: "Coffre de cauris",  amount: 1400, price: "8,99 €", shells: 3, tag: "Meilleure offre" }
  ];
  function buyPack(pack) {
    const wallet = window.xidataWallet;
    if (wallet && wallet.isNative()) {
      // Dans l'application Android, Google impose son propre système d'achat (Google Play)
      toast("🛒 Les achats dans l'application Android arrivent bientôt (Google Play).");
      return false;
    }
    if (!wallet || !wallet.enabled) {
      toast("🛒 Les achats ne sont pas encore ouverts. Reviens bientôt !");
      return false;
    }
    toast("Ouverture du paiement…");
    wallet.buy(pack.id).catch(error => {
      if (error && error.code === "needs-login") toast("Connecte-toi avec Google pour acheter (bouton plus bas).");
      else toast("Paiement impossible pour le moment : réessaie.");
    });
    return true;
  }

  function renderShop() {
    const box = $("#shopPacks");
    if (!box) return;
    box.innerHTML = "";
    PACKS.forEach(pack => {
      const row = document.createElement("div");
      row.className = "shop-pack";

      const icons = document.createElement("span");
      icons.className = "pack-icons";
      for (let i = 0; i < pack.shells; i++) icons.appendChild(makeCowrie());

      const info = document.createElement("span");
      const name = document.createElement("span");
      name.className = "pack-name";
      name.textContent = pack.name;
      if (pack.tag) {
        const tag = document.createElement("span");
        tag.className = "pack-tag";
        tag.textContent = pack.tag;
        name.appendChild(tag);
      }
      const amount = document.createElement("span");
      amount.className = "pack-amount";
      amount.textContent = pack.amount + " cauris";
      info.appendChild(name);
      info.appendChild(amount);

      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "buy";
      buy.textContent = "Acheter · " + pack.price;
      buy.addEventListener("click", () => buyPack(pack));

      row.appendChild(icons);
      row.appendChild(info);
      row.appendChild(buy);
      box.appendChild(row);
    });
  }

  function bindShop() {
    const sheet = $("#shopSheet");
    if (!sheet) return;
    $$("[data-open-shop]").forEach(btn =>
      btn.addEventListener("click", () => { renderShop(); refreshCoins(); sheet.hidden = false; })
    );
    $("#shopClose").addEventListener("click", () => { sheet.hidden = true; });
    sheet.addEventListener("click", event => { if (event.target === sheet) sheet.hidden = true; });
  }

  /* =====================================================
     Adaptateurs : un par mode de jeu
     ===================================================== */

  // ----- Mode 1 : Classique (variables et fonctions de game.js) -----
  const classic = {
    mode: "classic",
    ready: () =>
      typeof commitMove === "function" &&
      typeof legalMovesForPlayer === "function" &&
      typeof minimaxAi === "function" &&
      typeof showEnd === "function" &&
      typeof board !== "undefined" && Array.isArray(board) && board.length === SIZE * SIZE,
    boardEl: () => $("#board"),
    isAi: () => !!aiMode,
    isOver: () => !!gameOver,
    busy: () => !!aiThinking,
    paused: () => false,
    stable: () => true,
    actor: () => (gameOver ? null : currentPlayer),
    turnKey: () =>
      currentPlayer + "|" + board.map(p => (p ? p[0] : ".")).join("") + "|" +
      [...kings].join(",") + "|" + (pendingSanction ? "s" : ""),
    fresh: () =>
      lastMove === null && captures.black === 0 && captures.white === 0 &&
      kings.size === 0 && board.filter(Boolean).length === board.length - 1,
    winner: () => (gameOver ? currentPlayer : null),
    level: () => aiDifficulty,
    counts: () => ({
      black: board.filter(p => p === BLACK).length,
      white: board.filter(p => p === WHITE).length
    }),
    canDraw: () => !gameOver && !pendingSanction,
    declareDraw: () => {
      gameOver = true;
      selected = null;
      setStatus("Match nul : il reste un pion de chaque côté.");
      render();
      if (typeof saveOnlineState === "function") saveOnlineState();
      showEnd("Match nul", "Il reste un pion contre un pion : la partie est déclarée nulle.");
    },
    // Taille du plateau : 5 (24 pions) ou 7 (48 pions)
    size: () => (typeof SIZE === "number" ? SIZE : 5),
    setSize: n => {
      if (typeof setBoardSize !== "function") return false; // ancien game.js : pas de plateau 7×7
      setBoardSize(n);
      newGame();
      return true;
    },
    // Suivi des mouvements (pion immobilisé)
    boardCopy: () => board.slice(),
    motionStable: () => !pendingSanction,
    pieceCount: color => board.filter(p => p === color).length,
    canOthersMove: (color, except) => !!classicMobility && classicMobility(board, kings, color, except),
    // Identifiant du refus de capture en cours ("" s'il n'y en a pas)
    sanctionSig: () => {
      if (pendingSanction) return "p:" + pendingSanction.offender + ":" + pendingSanction.candidates.join(",");
      const text = statusText.textContent || "";
      return /^Capture refusée/.test(text) ? "s:" + text : "";
    },
    snapshot: () => ({
      board: board.slice(),
      kings: [...kings],
      currentPlayer,
      captures: { black: captures.black, white: captures.white },
      lastMove
    }),
    restore: snap => {
      board = snap.board.slice();
      kings = new Set(snap.kings);
      currentPlayer = snap.currentPlayer;
      captures = { black: snap.captures.black, white: snap.captures.white };
      lastMove = snap.lastMove;
      gameOver = false;
      selected = null;
      pendingSanction = null;
      chainPiece = null;
      chainPlayer = null;
      aiThinking = false;
      endModal.classList.add("hidden");
      render();
      setStatus("Coup annulé : à vous de rejouer.");
    },
    // Meilleur coup pour "color" : renvoie {from, to} (ou {to} pour une sanction)
    suggest: color => {
      if (pendingSanction) {
        const list = pendingSanction.candidates;
        return { to: list[Math.floor(Math.random() * list.length)] };
      }
      let moves = legalMovesForPlayer(color);
      if (!moves.length) return null;
      const captureMoves = moves.filter(m => m.capture !== null);
      if (captureMoves.length) moves = captureMoves; // la capture est obligatoire

      let best = null;
      let bestScore = color === BLACK ? -Infinity : Infinity;
      for (const move of moves) {
        const sim = simulateAiMove(board, kings, move, color);
        const score =
          minimaxAi(sim.board, sim.kings, 2, opponent(color), -Infinity, Infinity) +
          Math.random() * 0.01;
        if (color === BLACK ? score > bestScore : score < bestScore) {
          bestScore = score;
          best = move;
        }
      }
      return best ? { from: best.from, to: best.to } : null;
    }
  };

  // ----- Mode 2 : Personnalisé (accès fourni par le bloc de mode2.js) -----
  const custom = {
    mode: "custom",
    api: () => window.__mode2,
    ready() {
      const a = this.api();
      return !!(a && a.suggest && a.isAi && a.isBusy && a.declareDraw && a.setFrozen && a.othersCanMove);
    },
    boardEl: () => $("#customBoard"),
    isAi() { return this.api().isAi(); },
    isOver() { return !!this.api().get().gameOver; },
    busy() { return this.api().isBusy(); },
    paused() { return this.api().get().bonusPending > 0; }, // le retrait bonus a son propre minuteur
    stable() { const s = this.api().get(); return s.chain === null && s.bonusPending === 0; },
    actor() {
      const s = this.api().get();
      if (s.gameOver) return null;
      if (s.bonusPending > 0) return s.bonusPlayer;
      return s.phase === "placement" ? s.placing : s.turn;
    },
    turnKey() {
      const s = this.api().get();
      return JSON.stringify([s.phase, s.placing, s.turn, s.board, s.chain, s.bonusPending, s.openingMovePending]);
    },
    fresh() {
      const s = this.api().get();
      return s.phase === "placement" && s.board.every(x => x === null);
    },
    winner() { const s = this.api().get(); return s.gameOver ? s.turn : null; },
    level: () => $("#customDifficulty").value,
    counts() {
      const s = this.api().get();
      return {
        black: s.board.filter(x => x === BLACK).length,
        white: s.board.filter(x => x === WHITE).length
      };
    },
    canDraw() {
      const s = this.api().get();
      return !s.gameOver && s.phase === "play" && s.chain === null && s.bonusPending === 0;
    },
    declareDraw() { this.api().declareDraw(); },
    // Taille du plateau : 5 (24 pions) ou 7 (48 pions)
    size() { const a = this.api(); return a.getSize ? a.getSize() : 5; },
    setSize(n) {
      const a = this.api();
      if (!a.setSize) return false; // ancien mode2.js : pas de plateau 7×7
      a.setSize(n);
      return true;
    },
    // Suivi des mouvements (pion immobilisé)
    boardCopy() { return this.api().get().board.slice(); },
    motionStable() {
      const s = this.api().get();
      return s.phase === "play" && s.chain === null && s.bonusPending === 0 && !s.gameOver;
    },
    pieceCount(color) { return this.api().get().board.filter(p => p === color).length; },
    canOthersMove(color, except) { return this.api().othersCanMove(color, except); },
    sanctionSig: () => "",
    snapshot() {
      const s = this.api().get();
      return { ...s, board: s.board.slice(), captures: { black: s.captures.black, white: s.captures.white } };
    },
    restore(snap) {
      const copy = { ...snap, board: snap.board.slice(), captures: { ...snap.captures } };
      this.api().set(copy);
      this.api().render();
      const status = $("#customStatus");
      if (status) status.textContent = "Coup annulé : à vous de rejouer.";
    },
    suggest(color) { return this.api().suggest(color); }
  };

  const currentAdapter = () => ($("#gameMode").value === "custom" ? custom : classic);

  /* =====================================================
     Contexte de la partie
     ===================================================== */
  function contextOf(A) {
    if (window.onlineGameStarted) return "online";
    return A.isAi() ? "ai" : "local";
  }
  const myOnlineColor = () => (window.currentRoomRole === "host" ? WHITE : BLACK);

  function limitFor(ctx) {
    if (ctx === "online" && window.currentRoomTurnLimit !== undefined && window.currentRoomTurnLimit !== null) {
      return Number(window.currentRoomTurnLimit) || 0; // en ligne : le réglage de l'hôte s'applique aux deux
    }
    return Number(profiles[ctx].timer) || 0;
  }

  // Est-ce à CET appareil de jouer maintenant ?
  function humanActs(ctx, actor) {
    if (ctx === "local") return true;
    if (ctx === "ai") return actor === WHITE;
    return actor === myOnlineColor();
  }

  /* =====================================================
     Anti-répétition : un pion qui répète le même mouvement est immobilisé
     - il reste sur le plateau mais ne peut plus bouger (ni capturer)
     - son propriétaire continue avec ses autres pions
     - après 2 tours de son propriétaire, le pion redevient mobile
     - jamais s'il ne lui reste qu'un pion, ni si ses autres pions sont déjà immobiles ou bloqués
     - aucun match nul à cause de la répétition
     ===================================================== */
  const FREEZE_AFTER = 4; // coups consécutifs d'un même pion qui fait la navette entre 2 cases
  const FREEZE_TURNS = 2; // tours de son propriétaire pendant lesquels le pion reste immobilisé
  const newTracker = () => ({ prev: null, trail: { white: [], black: [] }, frozen: new Set(), owner: {}, left: {} });
  const trackers = { classic: newTracker(), custom: newTracker() };
  window.xidataFrozen = trackers.classic.frozen; // lu par les coups de game.js (Mode 1)
  let classicMobility = null;

  const repeatOn = () => !!window.xidataRules && window.xidataRules.repeat === "on";

  // Nombre d'allers-retours déjà faits si ce coup continue la navette (utilisé par l'ordinateur)
  function shuttleTimesFor(mode, side, from, to) {
    const t = trackers[mode].trail[side];
    return t.length >= 2 && t[t.length - 1] === from && t[t.length - 2] === to ? t.length - 2 : 0;
  }
  window.xidataShuttleTimes = (side, from, to) => shuttleTimesFor(currentAdapter().mode, side, from, to);

  const isShuttle = cells =>
    cells.length >= 3 && cells[0] !== cells[1] && cells.every((c, i) => i < 2 || c === cells[i - 2]);

  function syncFrozen(A) {
    if (A.mode === "custom" && A.ready()) A.api().setFrozen([...trackers.custom.frozen]);
  }
  function resetMotion(A) {
    const tr = trackers[A.mode];
    tr.prev = null;
    tr.trail = { white: [], black: [] };
    tr.frozen.clear();
    tr.owner = {};
    tr.left = {};
    syncFrozen(A);
  }
  const sameBoard = (a, b) => a.every((v, i) => v === b[i]);
  const countOf = (b, color) => b.filter(p => p === color).length;

  function tryFreeze(A, tr, color, index) {
    if (tr.frozen.has(index)) return;
    if (A.pieceCount(color) < 2) return;          // exception 1 : un seul pion
    if (!A.canOthersMove(color, index)) return;   // exception 2 : les autres pions sont immobiles ou bloqués
    tr.frozen.add(index);
    tr.owner[index] = color;
    tr.left[index] = FREEZE_TURNS;
    tr.trail[color] = [];
    syncFrozen(A);
    announce({ text: "IMMOBILISÉ !", sub: "Ce pion répète le même coup : il ne bouge plus pendant " + FREEZE_TURNS + " tours", sticker: "🧊", tone: "freeze" }, 3000);
    if (typeof window.xidataPlaySound === "function") window.xidataPlaySound("freeze");
  }

  // Observe chaque position stable : repère le pion qui a bougé et la navette entre deux cases
  function recordMotion(A) {
    if (!A.ready()) return;
    const tr = trackers[A.mode];
    if (!repeatOn()) { if (tr.frozen.size || tr.prev) resetMotion(A); return; }
    if (A.fresh()) { // nouvelle partie
      resetMotion(A);
      if (A.motionStable()) tr.prev = A.boardCopy();
      return;
    }
    if (!A.motionStable()) return;

    const cur = A.boardCopy();
    if (!tr.prev) { tr.prev = cur; return; }
    if (sameBoard(tr.prev, cur)) return;
    const prev = tr.prev;
    tr.prev = cur;

    const vacated = [];
    const arrived = [];
    for (let i = 0; i < cur.length; i++) {
      if (prev[i] === cur[i]) continue;
      if (cur[i] === null) vacated.push(i); else arrived.push(i);
    }
    const simple =
      vacated.length === 1 && arrived.length === 1 && prev[vacated[0]] === cur[arrived[0]] &&
      countOf(prev, WHITE) === countOf(cur, WHITE) && countOf(prev, BLACK) === countOf(cur, BLACK);

    // un pion immobilisé qui a disparu (capturé) n'est plus suivi
    tr.frozen.forEach(i => { if (cur[i] !== tr.owner[i]) { tr.frozen.delete(i); delete tr.owner[i]; delete tr.left[i]; } });

    // un tour de plus pour le joueur qui vient de jouer : ses pions immobilisés se rapprochent de leur libération
    const mover = arrived.length ? cur[arrived[0]] : null;
    let released = false;
    if (mover) {
      tr.frozen.forEach(i => {
        if (tr.owner[i] !== mover) return;
        tr.left[i] = (tr.left[i] || FREEZE_TURNS) - 1;
        if (tr.left[i] <= 0) { // après 2 tours, le pion redevient mobile
          tr.frozen.delete(i);
          delete tr.owner[i];
          delete tr.left[i];
          released = true;
        }
      });
    }
    if (released) {
      announce({ text: "LIBÉRÉ !", sub: "Ce pion peut de nouveau bouger", sticker: "🔓", tone: "win" }, 2000);
      syncFrozen(A);
    }

    if (!simple) { // capture ou retrait : irréversible, on repart de zéro
      tr.trail = { white: [], black: [] };
      syncFrozen(A);
      return;
    }

    const color = cur[arrived[0]];
    const from = vacated[0];
    const to = arrived[0];
    const trail = tr.trail[color];
    if (trail.length && trail[trail.length - 1] === from) trail.push(to);
    else tr.trail[color] = [from, to]; // un autre pion a bougé : nouvelle série
    const t = tr.trail[color];
    if (t.length > FREEZE_AFTER + 1) t.splice(0, t.length - (FREEZE_AFTER + 1));
    if (t.length === FREEZE_AFTER + 1 && isShuttle(t)) tryFreeze(A, tr, color, to);
    syncFrozen(A);
  }

  // Annuler : on retrouve aussi les pions immobilisés et les séries de cette époque
  const snapshotMotion = A => {
    const tr = trackers[A.mode];
    return {
      frozen: [...tr.frozen],
      owner: { ...tr.owner },
      left: { ...tr.left },
      trail: { white: tr.trail.white.slice(), black: tr.trail.black.slice() }
    };
  };
  function restoreMotion(A, motion) {
    const tr = trackers[A.mode];
    tr.frozen.clear();
    tr.owner = {};
    tr.left = {};
    tr.trail = { white: [], black: [] };
    if (motion) {
      motion.frozen.forEach(i => tr.frozen.add(i));
      tr.owner = { ...motion.owner };
      tr.left = { ...motion.left };
      tr.trail = { white: motion.trail.white.slice(), black: motion.trail.black.slice() };
    }
    tr.prev = A.motionStable() ? A.boardCopy() : null;
    syncFrozen(A);
  }

  const isOneVsOne = A => {
    const c = A.counts();
    return c.black === 1 && c.white === 1;
  };
  const isDrawEnd = A => A.isOver() && isOneVsOne(A);

  /* =====================================================
     Règles optionnelles (⚙️ Réglages) : pas de retour arrière
     La règle est fixée au début de chaque partie.
     En ligne, c'est la règle de celui qui crée la partie.
     ===================================================== */
  window.xidataRules = { noBack: "off", repeat: "off" };

  function rulesFor(ctx) {
    if (ctx === "online" && window.currentRoomRules) {
      // En ligne : les règles de l'hôte. Le pion immobilisé n'existe pas (encore) en ligne.
      const room = window.currentRoomRules;
      return { noBack: room.noBack || "off", repeat: "off", pieces: Number(room.pieces) === 48 ? 48 : 24 };
    }
    if (ctx === "online") {
      const o = profiles.online.rules;
      return { noBack: o.noBack || "off", repeat: "off", pieces: o.pieces === 48 ? 48 : 24 };
    }
    const r = (profiles[ctx] && profiles[ctx].rules) || {};
    return { noBack: r.noBack || "off", repeat: r.repeat || "on", pieces: r.pieces === 48 ? 48 : 24 };
  }

  // Mode 1 : on enveloppe les fonctions qui produisent les coups dans game.js
  let classicRulesInstalled = false;
  function installClassicRules() {
    if (classicRulesInstalled) return;
    if (typeof getMoves !== "function" || typeof captureMovesOnBoard !== "function" ||
        typeof getAiMovesOnBoard !== "function") return;
    classicRulesInstalled = true;

    const rule = () => window.xidataRules.noBack || "off";
    const freezeOn = () => window.xidataRules.repeat === "on";
    const tracker = trackers.classic;
    // Les Blancs avancent vers le haut du plateau, les Noirs vers le bas
    const backward = (player, from, to) => {
      const dr = rowOf(to) - rowOf(from);
      return player === WHITE ? dr > 0 : dr < 0;
    };

    const originalGetMoves = window.getMoves;
    const originalCapture = window.captureMovesOnBoard;

    // Coups d'un pion sur un plateau donné (règle du retour arrière appliquée, immobilisation non appliquée)
    function stateMoves(state, kingSet, index, player) {
      const mode = rule();
      const king = kingSet.has(index);
      const moves = [];
      for (const [dr, dc] of directions(index)) {
        let r = rowOf(index) + dr;
        let c = colOf(index) + dc;
        while (inside(r, c) && state[r * SIZE + c] === EMPTY) {
          const to = r * SIZE + c;
          if (!(mode !== "off" && !king && backward(player, index, to))) {
            moves.push({ from: index, to, capture: null, captures: [] });
          }
          if (!king) break;
          r += dr;
          c += dc;
        }
      }
      let caps = originalCapture(state, kingSet, index, player);
      if (mode === "all" && !king) caps = caps.filter(m => !backward(player, m.from, m.to));
      caps.forEach(m => moves.push({ from: index, to: m.to, capture: m.capture, captures: [m.capture] }));
      return moves;
    }

    // Le propriétaire a-t-il un autre pion (non immobilisé) capable de jouer ?
    function movableOthers(state, kingSet, player, except) {
      for (let j = 0; j < state.length; j++) {
        if (j === except || state[j] !== player || tracker.frozen.has(j)) continue;
        if (stateMoves(state, kingSet, j, player).length) return true;
      }
      return false;
    }
    classicMobility = movableOthers;

    // Un pion immobilisé ne bouge plus, tant que son propriétaire a un autre pion capable de jouer
    const blocked = (state, kingSet, index, player) =>
      freezeOn() && tracker.owner[index] === player && tracker.frozen.has(index) &&
      movableOthers(state, kingSet, player, index);

    window.getMoves = function (index) {
      const player = board[index];
      if (player && blocked(board, kings, index, player)) return [];
      const moves = originalGetMoves(index);
      const mode = rule();
      if (mode === "off" || kings.has(index)) return moves;
      return moves.filter(m => !((m.capture === null || mode === "all") && backward(player, m.from, m.to)));
    };

    window.captureMovesOnBoard = function (state, kingSet, index, player) {
      if (blocked(state, kingSet, index, player)) return [];
      const moves = originalCapture(state, kingSet, index, player);
      if (rule() !== "all" || kingSet.has(index)) return moves;
      return moves.filter(m => !backward(player, m.from, m.to));
    };

    // Ordinateur : évite de faire la navette (pour ne pas être immobilisé) et varie ses coups
    if (typeof chooseAiMove === "function" && typeof evaluateAiBoard === "function") {
      const originalChoose = window.chooseAiMove;
      window.chooseAiMove = function (moves) {
        if (!moves || moves.length < 2 || !freezeOn()) return originalChoose(moves);
        const level = aiDifficulty;
        const scored = moves.map(move => {
          const sim = simulateAiMove(board, kings, move, BLACK);
          let score;
          if (level === "easy") score = Math.random();
          else if (level === "medium") score = evaluateAiBoard(sim.board, sim.kings);
          else score = minimaxAi(sim.board, sim.kings, 2, WHITE, -Infinity, Infinity);
          let penalty = 0;
          if (move.capture === null) { // une capture est irréversible : jamais de navette
            const times = shuttleTimesFor("classic", BLACK, move.from, move.to);
            penalty = times >= 2 ? 60 : times === 1 ? 10 : 0;
          }
          return { move, adjusted: score - penalty };
        });
        const best = Math.max(...scored.map(s => s.adjusted));
        const margin = level === "easy" ? 0 : (level === "medium" ? 6 : 4); // on varie parmi les coups presque aussi bons
        const pool = scored.filter(s => s.adjusted >= best - margin);
        return pool[Math.floor(Math.random() * pool.length)].move;
      };
    }

    // Coups utilisés par l'ordinateur pour réfléchir (mêmes règles)
    window.getAiMovesOnBoard = function (state, kingSet, player) {
      const moves = [];
      state.forEach((piece, index) => {
        if (piece !== player || blocked(state, kingSet, index, player)) return;
        stateMoves(state, kingSet, index, player).forEach(m => moves.push(m));
      });
      const capturesOnly = moves.filter(m => m.capture !== null);
      return capturesOnly.length ? capturesOnly : moves;
    };
  }

  // Titre du plateau selon sa taille (5 × 5 ou 7 × 7)
  function labelBoard(A) {
    const size = A.size();
    const title = $(A.mode === "custom" ? "#customGame .board-heading h2" : "#classicGame .board-heading h2");
    if (title) title.textContent = (A.mode === "custom" ? "Plateau " : "") + size + " × " + size;
    const gameTitle = $("#gameTitle");
    if (gameTitle) {
      const base = A.mode === "custom" ? "Mode 2 · Personnalisé" : "Mode 1 · Classique";
      gameTitle.textContent = base + (size === 7 ? " · 48 pions" : "");
    }
  }

  // ---------- Choix rapide « 24 pions / 48 pions » (accueil et écran en ligne) ----------
  const piecesNow = () => {
    const values = CONTEXTS.map(c => (profiles[c].rules.pieces === 48 ? 48 : 24));
    return values.every(v => v === values[0]) ? values[0] : null;
  };
  function refreshPieceButtons() {
    const now = piecesNow();
    $$("[data-pieces]").forEach(btn => {
      const on = now !== null && Number(btn.dataset.pieces) === now;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
  }
  function setPiecesEverywhere(n) {
    const pieces = n === 48 ? 48 : 24;
    CONTEXTS.forEach(c => { profiles[c].rules.pieces = pieces; });
    saveSettings();
    refreshPieceButtons();
    renderSettings();
    toast("♟️ " + pieces + " pions : plateau " + (pieces === 48 ? "7×7" : "5×5") + ", dès la prochaine partie");
  }

  let appliedRuleKey = "";
  let sizeWarned = false;
  let ruleToastShown = false;
  function applyRules(A, ctx) {
    if (A.mode === "classic") installClassicRules();
    if (!A.fresh()) { ruleToastShown = false; return; } // on ne change pas les règles en cours de partie
    const r = rulesFor(ctx);
    const mode = r.noBack;

    // Nombre de pions : 24 (plateau 5×5) ou 48 (plateau 7×7). La partie repart à la bonne taille.
    const wantSize = r.pieces === 48 ? 7 : 5;
    const followsHost = ctx === "online" && window.currentRoomRole !== "host"; // l'invité reçoit la taille de l'hôte
    if (!followsHost && A.size() !== wantSize) {
      if (A.setSize(wantSize) !== false) return; // la partie repart à la bonne taille
      if (!sizeWarned) {
        sizeWarned = true;
        toast("⚠️ Pour jouer à 48 pions, mets à jour " + (A.mode === "custom" ? "mode2.js" : "game.js") + " sur GitHub.");
      }
    }

    const key = A.mode + "|" + ctx + "|" + r.noBack + "|" + r.repeat + "|" + r.pieces;
    if (key !== appliedRuleKey) {
      appliedRuleKey = key;
      window.xidataRules = { noBack: r.noBack, repeat: r.repeat, pieces: r.pieces };
      if (A.mode === "custom") A.api().setRules({ noBack: r.noBack, repeat: r.repeat });
    }
    if (mode !== "off" && !ruleToastShown) {
      ruleToastShown = true;
      toast("📏 Règle : les pions ne peuvent pas reculer");
    }
  }

  /* =====================================================
     Annonces stylées sur le plateau
     ===================================================== */
  let announceTimer = null;
  let announceOutTimer = null;

  function announce(info, duration) {
    let box = $("#boardAnnounce");
    if (!box) {
      box = document.createElement("div");
      box.id = "boardAnnounce";
      box.setAttribute("aria-live", "assertive");
      box.innerHTML =
        '<div class="ann-card"><span class="ann-sticker" aria-hidden="true"></span>' +
        '<span class="ann-text"></span><span class="ann-sub"></span></div>';
      document.body.appendChild(box);
    }
    const card = box.querySelector(".ann-card");
    box.querySelector(".ann-sticker").textContent = info.sticker || "";
    box.querySelector(".ann-text").textContent = info.text;
    box.querySelector(".ann-sub").textContent = info.sub || "";
    box.className = "tone-" + (info.tone || "win");

    // Placé au centre du plateau visible
    const A = currentAdapter();
    const el = A.ready() ? A.boardEl() : null;
    if (el && typeof el.getBoundingClientRect === "function") {
      const r = el.getBoundingClientRect();
      if (r.width > 0) {
        box.style.left = r.left + r.width / 2 + "px";
        box.style.top = r.top + r.height / 2 + "px";
        box.style.width = r.width + "px";
      }
    }

    box.hidden = false;
    card.classList.remove("out");
    card.classList.remove("pop");
    if (typeof card.offsetWidth !== "undefined") void card.offsetWidth; // relance l'animation
    card.classList.add("pop");

    clearTimeout(announceTimer);
    clearTimeout(announceOutTimer);
    announceTimer = setTimeout(() => {
      card.classList.remove("pop");
      card.classList.add("out");
      announceOutTimer = setTimeout(() => { box.hidden = true; }, 420);
    }, duration || 2600);
  }

  function announceEnd(A, ctx) {
    if (isDrawEnd(A)) {
      announce({ text: "MATCH NUL", sub: "Un pion contre un pion", sticker: "🤝", tone: "draw" }, 3400);
      return;
    }
    const winner = A.winner();
    const mine = ctx === "ai" ? WHITE : (ctx === "online" ? myOnlineColor() : null);
    if (mine === null) {
      announce({ text: "VICTOIRE !", sub: (winner === WHITE ? "Les Blancs" : "Les Noirs") + " gagnent", sticker: "🏆", tone: "win" }, 3400);
    } else if (winner === mine) {
      announce({ text: "VICTOIRE !", sub: "Bravo, tu as gagné", sticker: "🏆", tone: "win" }, 3400);
    } else {
      announce({ text: "DÉFAITE", sub: "À toi la revanche !", sticker: "😔", tone: "lose" }, 3400);
    }
  }

  // Refus de capture : "Soufflé !"
  let lastSanctionSig = "";
  let lastSanctionAt = 0;
  function checkSanction(A) {
    const sig = A.sanctionSig();
    if (sig && sig !== lastSanctionSig && Date.now() - lastSanctionAt > 1500) {
      lastSanctionAt = Date.now();
      announce({ text: "SOUFFLÉ !", sub: "Capture refusée : un pion est retiré", sticker: "💨", tone: "souffle" }, 2600);
    }
    lastSanctionSig = sig;
  }

  /* =====================================================
     Match nul : un pion contre un pion
     ===================================================== */
  function checkDraw(A, ctx) {
    if (A.isOver() || !A.canDraw()) return;
    const c = A.counts();
    if (c.black !== 1 || c.white !== 1) return;
    if (ctx === "online" && window.currentRoomRole !== "host") return; // l'hôte déclare, l'invité reçoit
    A.declareDraw();
  }

  /* =====================================================
     Jouer un coup en simulant les touchers sur le plateau
     ===================================================== */
  function playSuggestion(A, sug) {
    const cellAt = i => A.boardEl().children[i];
    if (sug.from !== undefined && sug.from !== null && cellAt(sug.from)) cellAt(sug.from).click();
    if (cellAt(sug.to)) cellAt(sug.to).click();
  }

  /* =====================================================
     Annuler : points de retour mémorisés avant chaque action du joueur
     ===================================================== */
  const stacks = { classic: [], custom: [] };

  function recordUndoPoint(A) {
    if (!A.ready() || window.onlineGameStarted) return;
    if (!A.isAi() || A.isOver() || A.busy() || !A.stable() || A.actor() !== WHITE) return;
    const snap = A.snapshot();
    const json = JSON.stringify(snap);
    const stack = stacks[A.mode];
    const top = stack[stack.length - 1];
    if (!top || top.json !== json) stack.push({ json, snap, motion: snapshotMotion(A) });
  }

  // Dernier point de retour différent de la position actuelle (-1 si aucun)
  function undoTarget(A) {
    const stack = stacks[A.mode];
    const current = JSON.stringify(A.snapshot());
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].json !== current) return i;
    }
    return -1;
  }

  /* =====================================================
     Indice
     ===================================================== */
  let hint = null; // { key, from, to }

  function applyHint(A) {
    const el = A.boardEl();
    if (!el) return;
    const marked = repeatOn() ? trackers[A.mode].frozen : null;
    Array.from(el.children).forEach((cell, i) => {
      cell.classList.toggle("hint-from", !!hint && hint.from === i);
      cell.classList.toggle("hint-to", !!hint && hint.to === i);
      const isFrozen = !!marked && marked.has(i);
      cell.classList.toggle("frozen", isFrozen); // pion immobilisé
      cell.setAttribute("data-frozen", isFrozen ? String(trackers[A.mode].left[i] || "") : "");
    });
  }

  function canAct(A) {
    return contextOf(A) === "ai" && !A.isOver() && !A.busy() && A.actor() === WHITE;
  }

  /* =====================================================
     Surveillance du plateau
     ===================================================== */
  function installCapture(A) {
    const el = A.boardEl();
    if (!el || el.__xidataExtras) return;
    el.__xidataExtras = true;
    // Avant chaque toucher du joueur : on mémorise la position (pour "Annuler")
    el.addEventListener("click", () => recordUndoPoint(A), true);
    // Le plateau est redessiné à chaque coup : on remet l'indice en surbrillance
    new MutationObserver(() => {
      if (A === currentAdapter()) recordMotion(A);
      applyHint(A);
    }).observe(el, { childList: true });
  }

  /* =====================================================
     Interface : barre de minuteur et boutons sous le plateau
     ===================================================== */
  function placeWidgets(A) {
    const panel = $(A.mode === "custom" ? "#customGame .board-panel" : "#classicGame .board-panel");
    const bar = $("#turnBar");
    const actions = $("#aiActions");
    const boardEl = A.boardEl();
    if (!panel || !boardEl) return;
    if (bar && bar.parentElement !== panel) panel.insertBefore(bar, boardEl);
    if (actions && actions.parentElement !== panel) panel.appendChild(actions);
  }

  function hideWidgets() {
    const bar = $("#turnBar");
    const actions = $("#aiActions");
    const chip = $("#gameCoins");
    if (bar) bar.hidden = true;
    if (actions) actions.hidden = true;
    if (chip) chip.hidden = true;
  }

  function updateActions(A, ctx) {
    const actions = $("#aiActions");
    const chip = $("#gameCoins");
    const show = ctx === "ai";
    if (actions) actions.hidden = !show;
    if (chip) chip.hidden = !show;
    if (!show) return;

    const mine = canAct(A);
    const hintBtn = $("#hintBtn");
    const undoBtn = $("#undoBtn");
    hintBtn.disabled = !mine;
    undoBtn.disabled = !mine || !A.stable() || undoTarget(A) < 0;
    hintBtn.classList.toggle("poor", totalCoins() < COST.hint);
    undoBtn.classList.toggle("poor", totalCoins() < COST.undo);
  }

  /* =====================================================
     Minuteur de tour
     ===================================================== */
  let timerKey = "";
  let deadline = 0;

  const fmt = seconds => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

  function whoText(ctx, actor) {
    if (ctx === "ai") return actor === WHITE ? "Votre tour" : "Tour de l'ordinateur";
    if (ctx === "online") return actor === myOnlineColor() ? "Votre tour" : "Tour de l'adversaire";
    return actor === WHITE ? "Tour des Blancs" : "Tour des Noirs";
  }

  function runTimer(A, ctx) {
    const bar = $("#turnBar");
    if (!bar) return;
    const limit = limitFor(ctx);
    const actor = A.actor();

    if (!limit || !actor || A.isOver() || A.paused()) {
      bar.hidden = true;
      timerKey = "";
      return;
    }

    const key = ctx + "|" + limit + "|" + A.turnKey();
    if (key !== timerKey) {
      timerKey = key;
      deadline = Date.now() + limit * 1000;
    }

    const aiTurn = ctx === "ai" && actor === BLACK;
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

    bar.hidden = false;
    $("#turnClock").textContent = aiTurn ? "🤖" : "⏳ " + fmt(remaining);
    $("#turnWho").textContent = whoText(ctx, actor);
    bar.classList.toggle("low", !aiTurn && remaining <= 10);

    // Temps écoulé : un coup est joué automatiquement (seulement par l'appareil du joueur concerné)
    if (!aiTurn && remaining === 0 && humanActs(ctx, actor) && !A.busy()) {
      deadline = Date.now() + 3000; // évite de rejouer en boucle si le coup échoue
      const sug = A.suggest(actor);
      if (sug) {
        toast("⏰ Temps écoulé : coup automatique");
        playSuggestion(A, sug);
      }
    }
  }

  /* =====================================================
     Fin de partie : annonce et récompense
     ===================================================== */
  const wasOver = { classic: false, custom: false };

  function checkGameOver(A, ctx) {
    const over = A.isOver();
    if (over && !wasOver[A.mode]) {
      announceEnd(A, ctx);
      if (ctx === "ai" && !isDrawEnd(A) && A.winner() === WHITE) {
        const amount = REWARD[A.level()] || REWARD.medium;
        addCoins(amount);
        toast("🎉 Victoire ! +" + amount + " {c}");
      }
    }
    wasOver[A.mode] = over;
  }

  /* =====================================================
     Boucle principale
     ===================================================== */
  function tick() {
    refreshCoins();
    refreshPieceButtons();
    const A = currentAdapter();
    if (document.body.dataset.view !== "game" || !A.ready()) {
      hideWidgets();
      return;
    }
    [classic, custom].forEach(adapter => { if (adapter.ready()) installCapture(adapter); });
    placeWidgets(A);

    const ctx = contextOf(A);
    if (ctx !== themedCtx) applyTheme(ctx); // chaque type de partie a ses couleurs
    applyRules(A, ctx); // règles optionnelles du type de partie
    labelBoard(A);
    if (A.fresh()) stacks[A.mode].length = 0; // nouvelle partie : plus rien à annuler

    recordMotion(A);
    checkDraw(A, ctx);
    if (hint && hint.key !== A.turnKey()) hint = null;
    applyHint(A);
    checkSanction(A);
    checkGameOver(A, ctx);
    updateActions(A, ctx);
    runTimer(A, ctx);
  }

  /* =====================================================
     Boutons Indice et Annuler
     ===================================================== */
  function onHint() {
    const A = currentAdapter();
    if (!A.ready() || !canAct(A)) return;
    const sug = A.suggest(WHITE);
    if (!sug) { toast("Aucun indice disponible."); return; }
    const key = A.turnKey();
    charge(COST.hint, () => {
      hint = { key, from: sug.from, to: sug.to };
      applyHint(A);
      toast("💡 Regarde les cases entourées en bleu");
    });
  }

  function onUndo() {
    const A = currentAdapter();
    if (!A.ready() || !canAct(A) || !A.stable()) return;
    const index = undoTarget(A);
    if (index < 0) { toast("Rien à annuler."); return; }
    const snap = stacks[A.mode][index].snap;
    const motion = stacks[A.mode][index].motion;
    charge(COST.undo, () => {
      stacks[A.mode].length = index;
      hint = null;
      A.restore(snap);
      restoreMotion(A, motion);
      toast("↩ Coup annulé");
    });
  }

  /* =====================================================
     Fenêtre Réglages : un onglet par type de partie
     ===================================================== */
  const radial = c => "radial-gradient(circle at 35% 30%," + c[0] + "," + c[1] + " 55%," + c[2] + ")";

  function buildChoices() {
    const pawnBox = $("#pawnChoices");
    const boardBox = $("#boardChoices");
    if (!pawnBox || !boardBox) return;
    const tab = settings.tab;
    const profile = profiles[tab];
    pawnBox.innerHTML = "";
    boardBox.innerHTML = "";

    Object.keys(PAWNS).forEach(id => {
      const p = PAWNS[id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice" + (profile.pawns === id ? " active" : "");
      btn.innerHTML =
        '<span class="swatch-pawns"><i style="background:' + radial(p.b) + '"></i>' +
        '<i style="background:' + radial(p.w) + '"></i></span><span class="choice-name"></span>';
      btn.querySelector(".choice-name").textContent = p.name;
      btn.addEventListener("click", () => {
        profile.pawns = id;
        saveSettings();
        if (themedCtx === tab) applyTheme(tab);
        buildChoices();
      });
      pawnBox.appendChild(btn);
    });

    Object.keys(BOARDS).forEach(id => {
      const b = BOARDS[id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice" + (profile.board === id ? " active" : "");
      btn.innerHTML =
        '<span class="swatch-board" style="border-color:' + b.border + ';background:' +
        "radial-gradient(circle at 28% 50%," + b.hole1 + " 0 5px,transparent 6px)," +
        "radial-gradient(circle at 72% 50%," + b.hole1 + " 0 5px,transparent 6px)," + b.base +
        '"></span><span class="choice-name"></span>';
      btn.querySelector(".choice-name").textContent = b.name;
      btn.addEventListener("click", () => {
        profile.board = id;
        saveSettings();
        if (themedCtx === tab) applyTheme(tab);
        buildChoices();
      });
      boardBox.appendChild(btn);
    });
  }

  function renderSettings() {
    $$("#settingsTabs [data-tab]").forEach(btn => {
      const on = btn.dataset.tab === settings.tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    buildChoices();
    const select = $("#timerSelect");
    if (select) select.value = String(profiles[settings.tab].timer || 0);
    const ruleSelect = $("#ruleSelect");
    if (ruleSelect) ruleSelect.value = profiles[settings.tab].rules.noBack || "off";
    const repeatSelect = $("#repeatSelect");
    if (repeatSelect) repeatSelect.value = profiles[settings.tab].rules.repeat || "on";
    const sizeSelect = $("#sizeSelect");
    if (sizeSelect) sizeSelect.value = String(profiles[settings.tab].rules.pieces === 48 ? 48 : 24);
    const note = $("#settingsNote");
    if (note) note.hidden = settings.tab !== "online";
  }

  function bindSheet() {
    const sheet = $("#settingsSheet");
    if (!sheet) return;

    const select = $("#timerSelect");
    if (select) {
      select.innerHTML = "";
      TIMER_OPTIONS.forEach(([seconds, label]) => {
        const option = document.createElement("option");
        option.value = String(seconds);
        option.textContent = label;
        select.appendChild(option);
      });
      select.addEventListener("change", () => {
        profiles[settings.tab].timer = Number(select.value) || 0;
        saveSettings();
      });
    }

    const ruleSelect = $("#ruleSelect");
    if (ruleSelect) {
      ruleSelect.innerHTML = "";
      RULE_OPTIONS.forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        ruleSelect.appendChild(option);
      });
      ruleSelect.addEventListener("change", () => {
        profiles[settings.tab].rules.noBack = ruleSelect.value;
        saveSettings();
      });
    }

    const sizeSelect = $("#sizeSelect");
    if (sizeSelect) {
      sizeSelect.innerHTML = "";
      PIECE_OPTIONS.forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = String(value);
        option.textContent = label;
        sizeSelect.appendChild(option);
      });
      sizeSelect.addEventListener("change", () => {
        profiles[settings.tab].rules.pieces = Number(sizeSelect.value) === 48 ? 48 : 24;
        saveSettings();
      });
    }

    const repeatSelect = $("#repeatSelect");
    if (repeatSelect) {
      repeatSelect.innerHTML = "";
      REPEAT_OPTIONS.forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        repeatSelect.appendChild(option);
      });
      repeatSelect.addEventListener("change", () => {
        profiles[settings.tab].rules.repeat = repeatSelect.value;
        saveSettings();
      });
    }

    $$("#settingsTabs [data-tab]").forEach(btn =>
      btn.addEventListener("click", () => { settings.tab = btn.dataset.tab; renderSettings(); })
    );

    $$("[data-open-settings]").forEach(btn =>
      btn.addEventListener("click", () => {
        // En cours de partie, on ouvre l'onglet du type de partie en cours
        const A = currentAdapter();
        if (document.body.dataset.view === "game" && A.ready()) settings.tab = contextOf(A);
        renderSettings();
        sheet.hidden = false;
      })
    );
    $("#settingsClose").addEventListener("click", () => { sheet.hidden = true; });
    sheet.addEventListener("click", event => { if (event.target === sheet) sheet.hidden = true; });
  }

  /* =====================================================
     Bonus quotidien
     ===================================================== */
  function dailyBonus() {
    const today = new Date().toISOString().slice(0, 10);
    if (load("xidata-daily", "") === today) return;
    save("xidata-daily", today);
    addCoins(DAILY_BONUS);
    toast("🎁 Bonus du jour : +" + DAILY_BONUS + " {c}");
  }

  /* =====================================================
     Démarrage
     ===================================================== */
  applyTheme("ai");
  $$("[data-pieces]").forEach(btn => btn.addEventListener("click", () => setPiecesEverywhere(Number(btn.dataset.pieces))));
  bindSheet();
  bindShop();
  renderSettings();
  refreshCoins();

  const hintBtn = $("#hintBtn");
  const undoBtn = $("#undoBtn");
  if (hintBtn) hintBtn.addEventListener("click", onHint);
  if (undoBtn) undoBtn.addEventListener("click", onUndo);

  dailyBonus();
  if (window.xidataPurchaseReturn === "ok") toast("✅ Paiement reçu ! Tes cauris arrivent dans quelques secondes {c}");
  else if (window.xidataPurchaseReturn === "annule") toast("Achat annulé : rien n'a été débité.");
  setInterval(tick, 250);

  // Utilisé par online.js (temps de réflexion de la salle) et pour les tests
  window.xidataSettings = {
    getTurnLimit: ctx => Number(profiles[ctx] && profiles[ctx].timer) || 0,
    getRules: ctx => ({
      noBack: (profiles[ctx] && profiles[ctx].rules.noBack) || "off",
      repeat: (profiles[ctx] && profiles[ctx].rules.repeat) || "on",
      pieces: profiles[ctx] && profiles[ctx].rules.pieces === 48 ? 48 : 24
    })
  };
  window.xidataExtras = {
    tick, setPiecesEverywhere, motion: { trackers, FREEZE_AFTER, FREEZE_TURNS, shuttleTimesFor }, coins: () => coins, total: totalCoins, setCoins, settings, profiles, stacks, announce, buyPack, toast,
    adapters: { classic, custom }
  };
})();

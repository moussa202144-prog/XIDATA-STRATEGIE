(() => {
  let N=5, center=12, PER=12; const B='black', W='white', E=null; // N : côtés du plateau (5 ou 7), PER : pions par joueur (12 ou 24)
  let board, phase, placing, turn, selected, chain, gameOver, aiMode, aiBusy, captures, lastMove, difficulty, openingMovePending;
  let bonusTimerDuration = 0;
let bonusTimerInterval = null;
let bonusTimerLocked = false;
  let previousWinner = null;
  let chainCaptureCount = 0;
  let bonusPending = 0;
let bonusPlayer = null;
let bonusOpponent = null;
  const $=s=>document.querySelector(s);
  const boardEl=$('#customBoard'), status=$('#customStatus'), turnEl=$('#customTurn'), blackCount=$('#customBlackCount'), whiteCount=$('#customWhiteCount'), blackCap=$('#customBlackCap'), whiteCap=$('#customWhiteCap'), modal=$('#customEndModal'), modalTitle=$('#customEndTitle'), modalMsg=$('#customEndMessage');
  const other=p=>p===B?W:B, name=p=>p===B?'Noirs':'Blancs', row=i=>Math.floor(i/N), col=i=>i%N, inside=(r,c)=>r>=0&&r<N&&c>=0&&c<N;
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  // Option : un pion ne peut plus reculer ("off" = désactivée, "moves" = déplacements, "all" = déplacements et captures)
  // Les Blancs avancent vers le haut du plateau, les Noirs vers le bas.
  let backRule='off';
  // Option : pion immobilisé quand il répète le même mouvement (le suivi est fait par extras.js)
  // et l'ordinateur évite de se répéter pour ne pas être immobilisé.
  let repeatRule='off';
  const frozen=new Set();
  // Un pion immobilisé ne bouge plus, tant que son propriétaire a un autre pion capable de jouer
  function ownerHasOtherMoves(p,except){
    for(let j=0;j<N*N;j++){if(j===except||board[j]!==p||frozen.has(j))continue;if(rawMoves(j).length)return true;}
    return false;
  }
  // Nombre d'allers-retours déjà faits par ce pion si ce coup continue la navette (0 sinon)
  function repeatTimes(m,side){
    if(m.cap!==null||repeatRule!=='on'||typeof window.xidataShuttleTimes!=='function')return 0;
    return window.xidataShuttleTimes(side,m.from,m.to);
  }
  function restrict(p,out){
    if(backRule==='off')return out;
    return out.filter(m=>{const dr=row(m.to)-row(m.from);const back=p===W?dr>0:dr<0;return !(back&&(m.cap===null||backRule==='all'));});
  }
  function say(t){status.textContent=t;}
  function reset(){difficulty=$('#customDifficulty').value;
  bonusTimerLocked = false;
  $('#bonusTimerMode').disabled = false;
bonusTimerDuration = Number($('#bonusTimerMode')?.value || 0);

if (bonusTimerInterval) {
  clearInterval(bonusTimerInterval);
  bonusTimerInterval = null;
}
  board=Array(N*N).fill(E); phase='placement'; placing=previousWinner||W; turn=previousWinner||B; selected=null; chain=null;
  chainCaptureCount = 0;               
  bonusPending = 0;
bonusPlayer = null;
bonusOpponent = null;
  gameOver=false; aiBusy=false; captures={[B]:0,[W]:0}; lastMove=null; openingMovePending=true; modal.classList.add('hidden'); $('#bonusPanel')?.classList.add('hidden'); $('#chainPanel')?.classList.add('hidden'); say(`Placement : les ${name(placing)} posent leur premier pion. La case centrale reste vide.`); render();if(aiMode&&placing===B)scheduleAI();}
  function rawMoves(i){const p=board[i];if(p!==B&&p!==W)return [];let out=[];for(const [dr,dc] of dirs){let r=row(i)+dr,c=col(i)+dc;if(!inside(r,c))continue;let j=r*N+c;if(board[j]===E)out.push({from:i,to:j,cap:null});else if(board[j]===other(p)){let rr=r+dr,cc=c+dc;if(inside(rr,cc)&&board[rr*N+cc]===E)out.push({from:i,to:rr*N+cc,cap:j});}}return restrict(p,out);}
  function movesFrom(i){
    const p=board[i];
    if(repeatRule==='on'&&p&&frozen.has(i)&&ownerHasOtherMoves(p,i))return [];
    return rawMoves(i);
  }
  function allMoves(p){let a=[];board.forEach((v,i)=>{if(v===p)a.push(...movesFrom(i));});return a;}
  function availableMoves(i){const moves=movesFrom(i);return openingMovePending&&phase==='play'&&board[i]===turn?moves.filter(m=>m.to===center):moves;}
  function hasCenterOpeningMove(p=turn){return allMoves(p).some(m=>m.to===center);}
  // Mode 2 : un joueur n'est pas bloqué s'il occupe l'une des quatre
  // cases autour du centre, ou s'il peut capturer en atterrissant au centre.
  function canAvoidBlock(p){
    if([center-N,center-1,center+1,center+N].some(i=>board[i]===p))return true;
    return allMoves(p).some(m=>m.to===center&&m.cap!==null);
  }
  function render(){boardEl.style.setProperty('--board-size',N);boardEl.innerHTML='';let dest=new Map();if(selected!==null)for(const m of availableMoves(selected))dest.set(m.to,m.cap!==null);board.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.className='cell '+((row(i)+col(i))%2?'dark':'light');b.setAttribute('aria-label',p===B?'Pion noir':p===W?'Pion blanc':i===center?'Case centrale vide':'Case vide');if(i===selected)b.classList.add('selected');if(dest.has(i))b.classList.add(dest.get(i)?'capture-destination':'destination');if(i===lastMove)b.classList.add('last-move');if(p===B||p===W){let s=document.createElement('span');s.className='stone '+p;b.append(s);}else{let d=document.createElement('span');d.style.cssText='width:10%;height:10%;border-radius:50%;background:rgba(30,50,30,.24)';b.append(d);}b.onclick=()=>click(i);boardEl.append(b);});blackCount.textContent=board.filter(x=>x===B).length;whiteCount.textContent=board.filter(x=>x===W).length;blackCap.textContent=captures[B];whiteCap.textContent=captures[W];turnEl.textContent=phase==='placement'?`Placement : ${name(placing)}`:`Au tour des ${name(turn)}`;$('#customPhase').textContent=phase==='placement'?'Phase de placement':'Phase de jeu';$('#customHint').textContent=phase==='placement'?`Pions à placer — Blancs : ${PER-board.filter(x=>x===W).length} · Noirs : ${PER-board.filter(x=>x===B).length}`:'Sélectionnez un pion puis une destination verte. Les captures sont en jaune.';}


function click(i) {
  if (gameOver || aiBusy) return;

  // Choix des pions bonus
  if (bonusPending > 0) {
    if (board[i] !== bonusOpponent) {
      say('Touchez un pion adverse pour le retirer.');
      return;
    }

    board[i] = E;
    bonusPending--;

    if (bonusPending > 0) {
      say(`Choisissez encore ${bonusPending} pion(s) adverse(s) à retirer.`);
      render();
    } else {
      $('#bonusPanel')?.classList.add('hidden');

      if (bonusTimerInterval) {
        clearInterval(bonusTimerInterval);
        bonusTimerInterval = null;
      }

      render();

      if (board.filter(p => p === bonusOpponent).length === 0) {
        finish(
          bonusPlayer,
          `${name(bonusPlayer)} gagnent : tous les pions adverses ont été retirés.`
        );
        return;
      }

      finishTurn(
        bonusPlayer,
        bonusOpponent,
        'Captures et retraits bonus effectués.'
      );
    }
    return;
  }

  // Empêcher de jouer à la place de l'IA
  if (
    aiMode &&
    phase === 'placement' &&
    placing === B
  ) return;

  if (
    aiMode &&
    phase === 'play' &&
    turn === B
  ) return;

  // Phase de placement
  if (phase === 'placement') {
    if (board[i] !== E || i === center) return;

    const placed = placing;
    const countBefore = board.filter(x => x === placed).length;

    if (placed === turn && countBefore === PER - 1) {
      board[i] = placed;
      const canStart = hasCenterOpeningMove(turn);
      board[i] = E;

      if (!canStart) {
        say(
          `Le dernier pion des ${name(turn)} doit permettre un déplacement ou une capture vers la case centrale.`
        );
        return;
      }
    }

    board[i] = placed;
    const count = board.filter(x => x === placed).length;

    if (
      board.filter(x => x === B).length === PER &&
      board.filter(x => x === W).length === PER
    ) {
      if (!hasCenterOpeningMove(turn)) {
        finish(
          other(turn),
          `Les ${name(turn)} ont perdu : aucun déplacement ni aucune capture vers la case centrale n’est possible.`
        );
      } else {
        phase = 'play';
        lockBonusTimerSettings();
        openingMovePending = true;

        say(
          `Placement terminé. Les ${name(turn)} commencent : ils doivent entrer au centre, par déplacement ou capture.`
        );
      }
    } else {
      placing = other(placed);

      say(
        `${name(placed)} : pion ${count}/${PER} placé. À ${name(placing)} de placer un pion.`
      );
    }

    render();

    if (
      phase === 'play' &&
      !hasCenterOpeningMove(turn)
    ) {
      finish(
        other(turn),
        `Les ${name(turn)} ont perdu : aucun déplacement ni aucune capture vers la case centrale n’est possible.`
      );
    } else if (
      aiMode &&
      phase === 'placement' &&
      placing === B
    ) {
      scheduleAI();
    } else if (
      aiMode &&
      phase === 'play' &&
      turn === B
    ) {
      scheduleAI();
    }

    return;
  }

  // Phase de déplacement
  if (selected !== null) {
    const m = availableMoves(selected).find(x => x.to === i);

    if (m) {
      play(m);
      return;
    }

    if (
      board[i] === turn &&
      (chain === null || i === chain)
    ) {
      selected = i;
      render();
      return;
    }

    if (chain !== null) return;

    selected = null;
    render();
    return;
  }

  if (
    board[i] === turn &&
    (chain === null || i === chain)
  ) {
    selected = i;
    render();
  }
}


function play(m) {
  const p = turn;
  const e = other(p);

  if (openingMovePending) {
    if (m.to !== center) return;
    openingMovePending = false;
  }

  board[m.to] = p;
  board[m.from] = E;
  lastMove = m.to;
  selected = null;

  if (m.cap !== null) {
    if (chain === null) chainCaptureCount = 0;

    chainCaptureCount++;

    board[m.cap] = E;
    captures[p]++;

    chain = m.to;

    const next = movesFrom(chain).filter(x => x.cap !== null);

    if (next.length) {
      selected = chain;
      say('Capture en chaîne : choisissez une destination pour poursuivre.');
      render();

      if (aiMode && turn === B) scheduleAI();
      return;
    }

    chain = null;

    const bonusCount = chainCaptureCount;
    chainCaptureCount = 0;

    startBonusRemoval(bonusCount, p);
    return;
  }

  finishTurn(p, e, 'Déplacement effectué.');
}


function finishTurn(p, next, msg) {
  if (bonusTimerInterval) {
  clearInterval(bonusTimerInterval);
  bonusTimerInterval = null;
  }
  chain = null;
  selected = null;
  bonusPending = 0;
  bonusPlayer = null;
  bonusOpponent = null;

  $('#bonusPanel')?.classList.add('hidden');
  $('#chainPanel')?.classList.add('hidden');

  if (board.filter(x => x === next).length === 0) {
    finish(p, `${name(p)} gagnent : tous les pions adverses ont été retirés.`);
    return;
  }

  turn = next;

  if (allMoves(next).length === 0) {
    finish(p, `${name(p)} gagnent : les ${name(next)} ne peuvent déplacer aucun pion.`);
    return;
  }

  say(`${msg} Au tour des ${name(next)}.`);
  render();

  if (aiMode && turn === B) scheduleAI();
}



function startBonusCountdown() {
  if (bonusTimerInterval) {
    clearInterval(bonusTimerInterval);
    bonusTimerInterval = null;
  }

  if (bonusTimerDuration === 0) {
  const timerDisplay = $('#bonusTimer');
  if (timerDisplay) {
    timerDisplay.textContent = '⏳ Sans limite de temps';
  }
  return;
  }

  let secondsLeft = bonusTimerDuration;
  const timerDisplay = $('#bonusTimer');

  if (timerDisplay) {
    timerDisplay.textContent = `⏳ Temps restant : ${secondsLeft} s`;
  }

  bonusTimerInterval = setInterval(() => {
    secondsLeft--;

    if (timerDisplay) {
      timerDisplay.textContent = `⏳ Temps restant : ${secondsLeft} s`;
    }

    if (secondsLeft <= 0) {
      clearInterval(bonusTimerInterval);
      bonusTimerInterval = null;

      const player = bonusPlayer;
      const opponent = bonusOpponent;

      $('#bonusPanel')?.classList.add('hidden');

      say('Temps écoulé ! Les bonus restants sont annulés.');

      finishTurn(
        player,
        opponent,
        'Temps écoulé : les bonus restants sont annulés.'
      );
    }
  }, 1000);
}




function startBonusRemoval(count, player) {
  bonusPending = count;
  bonusPlayer = player;
  bonusOpponent = other(player);

  selected = null;
  chain = null;

  const remaining = board.filter(
    p => p === bonusOpponent
  ).length;

  bonusPending = Math.min(bonusPending, remaining);

  if (bonusPending === 0) {
    finish(
      bonusPlayer,
      `${name(bonusPlayer)} gagnent : tous les pions adverses ont été retirés.`
    );
    return;
  }

  if (aiMode && bonusPlayer === B) {
    removeBonusAI();
    return;
  }

  $('#bonusPanel')?.classList.remove('hidden');
  startBonusCountdown();

  say(
    `Les ${name(bonusPlayer)} doivent retirer ${bonusPending} pion(s) bonus.`
  );

  render();
}




function removeBonusAI() {
  if (bonusTimerInterval) {
  clearInterval(bonusTimerInterval);
  bonusTimerInterval = null;
  }
  while (bonusPending > 0) {
    const choices = board
      .map((p, i) => p === bonusOpponent ? i : -1)
      .filter(i => i >= 0);

    if (choices.length === 0) break;

    const i = choices[
      Math.floor(Math.random() * choices.length)
    ];

    board[i] = E;
    bonusPending--;
  }

  bonusPending = 0;

  $('#bonusPanel')?.classList.add('hidden');

  render();

  if (board.filter(p => p === bonusOpponent).length === 0) {
    finish(
      bonusPlayer,
      `${name(bonusPlayer)} gagnent : tous les pions adverses ont été retirés.`
    );
    return;
  }

  finishTurn(
    bonusPlayer,
    bonusOpponent,
    'Captures et retraits bonus effectués.'
  );
}



  function finish(p,msg){gameOver=true;previousWinner=p;turn=p;say(msg);render();modalTitle.textContent=`${name(p)} gagnent !`;modalMsg.textContent=msg;modal.classList.remove('hidden');}

function lockBonusTimerSettings() {
  bonusTimerLocked = true;

  const setting = $('#bonusTimerMode');
  if (setting) {
    setting.disabled = true;
  }
}

  function scheduleAI(){if(!aiMode||gameOver||aiBusy||turn!==B&&phase==='play'||placing!==B&&phase==='placement')return;aiBusy=true;say('L’ordinateur réfléchit…');setTimeout(()=>{aiBusy=false;if(gameOver)return;if(phase==='placement'){let spots=board.map((x,i)=>x===E&&i!==center?i:-1).filter(i=>i>=0);const starter=turn;const starterCountNow=board.filter(x=>x===starter).length;if(starter===B&&starterCountNow===PER-1)spots=spots.filter(i=>{board[i]=B;const ok=hasCenterOpeningMove();board[i]=E;return ok;});let i=choosePlacement(spots);if(i!==undefined){board[i]=B;let n=board.filter(x=>x===B).length;if(board.filter(x=>x===B).length===PER&&board.filter(x=>x===W).length===PER){
  phase='play';
lockBonusTimerSettings();
openingMovePending=true;say(`Placement terminé. Les ${name(turn)} commencent.`);}else{placing=W;say(`Noirs : pion ${n}/${PER} placé. À Blancs de placer un pion.`);}render();if(phase==='play'&&!hasCenterOpeningMove(turn))finish(other(turn),`Les ${name(turn)} ont perdu : aucun déplacement ni aucune capture vers la case centrale n’est possible.`);else if(phase==='play'){openingMovePending=true;if(turn===B)scheduleAI();}}return;}let options=chain!==null?movesFrom(chain).filter(m=>m.cap!==null):allMoves(B);if(openingMovePending)options=options.filter(m=>m.to===center);if(!options.length){finish(W,'Les Noirs sont bloqués.');return;}let m=chooseMove(options);play(m);},450);}
  $('#customRestart').onclick=reset;$('#customPlayAgain').onclick=reset;$('#customOpponent').onchange=e=>{aiMode=e.target.value==='ai';$('#customDifficultyWrap').classList.toggle('hidden',!aiMode);$('#customDifficulty').classList.toggle('hidden',!aiMode);reset();};$('#customDifficulty').onchange=reset;
  $('#bonusTimerMode').onchange = reset;
  function choosePlacement(spots) {
  if (!spots.length) return undefined;

  if (difficulty === 'easy') {
    return spots[Math.floor(Math.random() * spots.length)];
  }

  const ranked = spots.map(i => {
    let score = 0;

    const r = row(i);
    const c = col(i);

    // Favoriser les positions proches du centre
    const centerDistance = Math.abs(r - (N-1)/2) + Math.abs(c - (N-1)/2);
    score += (8 - centerDistance) * (difficulty === 'hard' ? 5 : 2);

    // Éviter de placer un pion directement exposé
let danger = 0;

for (const [dr, dc] of dirs) {
  const enemyR = r + dr;
  const enemyC = c + dc;
  const landingR = r + 2 * dr;
  const landingC = c + 2 * dc;

  if (
    inside(enemyR, enemyC) &&
    inside(landingR, landingC) &&
    board[enemyR * N + enemyC] === W &&
    board[landingR * N + landingC] === E
  ) {
    danger++;
  }
}

    score -= danger * (difficulty === 'hard' ? 12 : 4);

    // Légère variation pour éviter les choix toujours identiques
    score += Math.random() * (difficulty === 'hard' ? 0.1 : 5);

    return { i, score };
  });

  ranked.sort((a, b) => b.score - a.score);

  return ranked[0].i;
  }
  function chooseMove(options) {
  if (!options.length) return null;

  if (difficulty === 'easy') {
    const fresh = options.filter(m => repeatTimes(m, B) < 2);
    const pool = fresh.length ? fresh : options;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const opponent = other(B);

  const ranked = options.map(m => {
    const simulated = board.slice();

    simulated[m.to] = B;
    simulated[m.from] = E;

    let score = 0;

    // 1. Valoriser les captures
    if (m.cap !== null) {
      simulated[m.cap] = E;
      score += 100;
    }

    // 2. Favoriser les positions centrales
    const distance =
      Math.abs(row(m.to) - (N-1)/2) +
      Math.abs(col(m.to) - (N-1)/2);

    score += (8 - distance) * 5;

    // 3. Évaluer les possibilités de capture adverses
    let danger = 0;

    for (let i = 0; i < N*N; i++) {
      if (simulated[i] !== opponent) continue;

      const r = row(i);
      const c = col(i);

      for (const [dr, dc] of dirs) {
        const middleR = r + dr;
        const middleC = c + dc;
        const landingR = r + 2 * dr;
        const landingC = c + 2 * dc;

        if (
          inside(middleR, middleC) &&
          inside(landingR, landingC) &&
          simulated[middleR * N + middleC] === B &&
          simulated[landingR * N + landingC] === E
        ) {
          danger++;
        }
      }
    }

    score -= danger * 35;

    // 4. Favoriser les déplacements qui gardent des possibilités
    let mobility = 0;

    for (let i = 0; i < N*N; i++) {
      if (simulated[i] !== B) continue;

      for (const [dr, dc] of dirs) {
        const rr = row(i) + dr;
        const cc = col(i) + dc;

        if (inside(rr, cc) && simulated[rr * N + cc] === E) {
          mobility++;
        }
      }
    }

    score += mobility * 2;

    // 5. Anti-répétition : on évite de refaire une position déjà vue (sauf si l'ordinateur est en difficulté)
    const times = repeatTimes(m, B);
    score -= times >= 2 ? 60 : times === 1 ? 10 : 0;

    // 6. Variation pour diversifier les coups proches
    score += Math.random() * (repeatRule === 'on' ? 3 : 0.1);

    return { m, score };
  });

  ranked.sort((a, b) => b.score - a.score);

  return ranked[0].m;
  }
  reset();

  // ---- Jeu en ligne : accès à l'état du jeu pour mode2-online.js ----
  window.__mode2 = {
    get: () => ({
      size: N, board, phase, placing, turn, chain, gameOver, captures, lastMove,
      openingMovePending, chainCaptureCount, bonusPending, bonusPlayer,
      bonusOpponent, previousWinner, bonusTimerDuration
    }),
    set: s => {
      const n = s.size || Math.round(Math.sqrt(s.board.length)) || 5;
      if (n !== N) { N = n === 7 ? 7 : 5; center = (N * N - 1) / 2; PER = center; frozen.clear(); }
      board = s.board.slice();
      phase = s.phase;
      placing = s.placing;
      turn = s.turn;
      chain = s.chain;
      gameOver = s.gameOver;
      captures = { [B]: s.captures.black, [W]: s.captures.white };
      lastMove = s.lastMove;
      openingMovePending = s.openingMovePending;
      chainCaptureCount = s.chainCaptureCount;
      bonusPending = s.bonusPending;
      bonusPlayer = s.bonusPlayer;
      bonusOpponent = s.bonusOpponent;
      previousWinner = s.previousWinner;
      bonusTimerDuration = s.bonusTimerDuration;
      selected = null;
      aiBusy = false;
      const timerSelect = $('#bonusTimerMode');
      if (timerSelect) timerSelect.value = String(bonusTimerDuration);
      if (phase === 'play') lockBonusTimerSettings();
    },
    // Taille du plateau : 5 (24 pions) ou 7 (48 pions) ; relance une partie neuve
    setSize: n => { N = n === 7 ? 7 : 5; center = (N * N - 1) / 2; PER = center; frozen.clear(); reset(); },
    getSize: () => N,
    setRules: r => { backRule = (r && r.noBack) || 'off'; repeatRule = (r && r.repeat) === 'on' ? 'on' : 'off'; },
    getRules: () => ({ noBack: backRule, repeat: repeatRule }),
    // Pions immobilisés (liste d'indices) et test "le propriétaire a-t-il un autre pion mobile ?"
    setFrozen: list => { frozen.clear(); (list || []).forEach(i => frozen.add(i)); },
    getFrozen: () => Array.from(frozen),
    othersCanMove: (color, except) => ownerHasOtherMoves(color, except),
    isAi: () => !!aiMode,
    isBusy: () => !!aiBusy,
    // Un pion contre un pion : match nul
    declareDraw: () => {
      if (gameOver) return;
      gameOver = true;
      selected = null;
      say('Match nul : il reste un pion de chaque côté.');
      render();
      modalTitle.textContent = 'Match nul';
      modalMsg.textContent = 'Il reste un pion contre un pion : la partie est déclarée nulle.';
      modal.classList.remove('hidden');
    },
    // Meilleur coup conseillé pour la couleur "color" : {to} (placement ou retrait), {from, to} (déplacement)
    suggest: color => {
      if (gameOver) return null;
      const me = color || (phase === 'placement' ? placing : turn);
      const enemy = other(me);
      const near = i => 8 - Math.abs(row(i) - (N-1)/2) - Math.abs(col(i) - (N-1)/2);
      const threatsOn = (state, i, victim) => {
        let count = 0;
        for (const [dr, dc] of dirs) {
          const mr = row(i) + dr, mc = col(i) + dc, lr = row(i) + 2 * dr, lc = col(i) + 2 * dc;
          if (inside(mr, mc) && inside(lr, lc) && state[mr * N + mc] === victim && state[lr * N + lc] === E) count++;
        }
        return count;
      };

      // Retrait d'un pion bonus : le pion adverse le plus menaçant
      if (bonusPending > 0) {
        let best = -1, bestScore = -Infinity;
        board.forEach((p, i) => {
          if (p !== enemy) return;
          const score = threatsOn(board, i, me) * 10 + near(i);
          if (score > bestScore) { bestScore = score; best = i; }
        });
        return best >= 0 ? { to: best } : null;
      }

      // Placement
      if (phase === 'placement') {
        let spots = board.map((x, i) => (x === E && i !== center ? i : -1)).filter(i => i >= 0);
        if (me === turn && board.filter(x => x === me).length === PER - 1) {
          spots = spots.filter(i => { board[i] = me; const ok = hasCenterOpeningMove(turn); board[i] = E; return ok; });
        }
        if (!spots.length) return null;
        let best = spots[0], bestScore = -Infinity;
        for (const i of spots) {
          const score = near(i) * 3 + Math.random();
          // danger : un pion adverse voisin pourrait sauter par-dessus ce pion
          let danger = 0;
          for (const [dr, dc] of dirs) {
            const er = row(i) + dr, ec = col(i) + dc, lr = row(i) + 2 * dr, lc = col(i) + 2 * dc;
            if (inside(er, ec) && inside(lr, lc) && board[er * N + ec] === enemy && board[lr * N + lc] === E) danger++;
          }
          const total = score - danger * 8;
          if (total > bestScore) { bestScore = total; best = i; }
        }
        return { to: best };
      }

      // Phase de jeu
      let options = chain !== null ? movesFrom(chain).filter(m => m.cap !== null) : allMoves(me);
      if (openingMovePending) options = options.filter(m => m.to === center);
      if (!options.length) return null;
      let bestMove = options[0], bestScore = -Infinity;
      for (const m of options) {
        const sim = board.slice();
        sim[m.to] = me;
        sim[m.from] = E;
        let score = 0;
        if (m.cap !== null) { sim[m.cap] = E; score += 100; }
        score += near(m.to) * 5;
        let danger = 0;
        for (let i = 0; i < N*N; i++) if (sim[i] === enemy) danger += threatsOn(sim, i, me);
        score -= danger * 35;
        let mobility = 0;
        for (let i = 0; i < N*N; i++) {
          if (sim[i] !== me) continue;
          for (const [dr, dc] of dirs) {
            const rr = row(i) + dr, cc = col(i) + dc;
            if (inside(rr, cc) && sim[rr * N + cc] === E) mobility++;
          }
        }
        score += mobility * 2 + Math.random() * 0.1;
        if (score > bestScore) { bestScore = score; bestMove = m; }
      }
      return { from: bestMove.from, to: bestMove.to };
    },
    render: () => render(),
    reset: () => reset(),
    stopAI: () => {
      aiMode = false;
      aiBusy = false;
      const opp = $('#customOpponent');
      if (opp) opp.value = 'human';
      $('#customDifficultyWrap')?.classList.add('hidden');
      $('#customDifficulty')?.classList.add('hidden');
    }
  };

  // Charge la synchronisation en ligne du Mode 2 (une seule fois)
  if (!window.__mode2OnlineLoaded) {
    window.__mode2OnlineLoaded = true;
    const loader = document.createElement('script');
    loader.src = 'mode2-online.js';
    document.body.appendChild(loader);
  }
})();

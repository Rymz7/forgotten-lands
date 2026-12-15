// Forgotten Lands - forest exploration and timing-QTE combat prototype.
(() => {
  "use strict";

  // Keep the existing homepage, forms and settings interactions working.
  document.querySelectorAll('input[type="range"]').forEach((range) => {
    const output = range.parentElement.querySelector("output");
    if (!output) return;
    const update = () => {
      output.value = `${range.value}%`;
      output.textContent = `${range.value}%`;
    };
    range.addEventListener("input", update);
    update();
  });

  document.querySelectorAll(".demo-form").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const message = form.querySelector(".form-message");
      const password = form.querySelector('[name="password"]');
      const confirm = form.querySelector('[name="confirmPassword"]');
      if (password && confirm && password.value !== confirm.value) {
        message.textContent = "The passwords do not match.";
        message.classList.add("message-error");
        return;
      }
      message.textContent = "This is a frontend demo. Account authentication is not connected yet.";
      message.classList.remove("message-error");
    });
  });

  const startGuest = document.querySelector("#start-guest");
  if (startGuest) {
    startGuest.addEventListener("click", () => {
      try { localStorage.setItem("fl_guest_session", "active"); } catch (_) {}
      window.location.href = "./game.html";
    });
  }

  const mapGrid = document.querySelector("#map-grid");
  if (!mapGrid) return;

  const $ = (selector) => document.querySelector(selector);
  const token = $("#player-token");
  const clock = $("#game-clock");
  const message = $("#game-message");
  const hpValue = $("#hp-value");
  const energyValue = $("#energy-value");
  const hpMeter = $("#hp-meter");
  const energyMeter = $("#energy-meter");
  const stepsValue = $("#steps-value");
  const safeValue = $("#safe-value");
  const chanceValue = $("#chance-value");

  const MAX_HP = 20;
  const MAX_ENERGY = 10;
  const SAFE_STEPS = 5;
  const ENCOUNTER_CHANCE = 0.35;
  const COLUMNS = 11;
  const ROWS = 9;

  const state = {
    x: 5,
    y: 4,
    steps: 0,
    minutes: 360,
    hp: MAX_HP,
    energy: MAX_ENERGY,
    inBattle: false,
    enemy: null,
    playerTurn: true,
    pendingAction: null,
    qte: null,
    qteTimer: null,
    qteAnimation: null,
    lastBattleResult: ""
  };

  const enemies = [
    { name: "Cursed Wolf", icon: "W", hp: 12, damage: 3 },
    { name: "Mossling", icon: "M", hp: 9, damage: 2 },
    { name: "Lost Warden", icon: "†", hp: 15, damage: 4 }
  ];

  // Build the forest map. The player starts in its central clearing.
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLUMNS; col += 1) {
      const tile = document.createElement("div");
      const isEdge = row === 0 || col === 0 || row === ROWS - 1 || col === COLUMNS - 1;
      const variation = (row * 7 + col * 11) % 5;
      tile.className = `map-tile forest-tile forest-variant-${variation}${isEdge ? " forest-edge" : ""}`;
      mapGrid.appendChild(tile);
    }
  }

  function render() {
    token.style.left = `${(state.x + 0.5) / COLUMNS * 100}%`;
    token.style.top = `${(state.y + 0.5) / ROWS * 100}%`;

    const hour = Math.floor(state.minutes / 60) % 24;
    const minute = state.minutes % 60;
    const suffix = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    clock.textContent = `${String(displayHour).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${suffix}`;

    hpValue.textContent = `${state.hp} / ${MAX_HP}`;
    energyValue.textContent = `${state.energy} / ${MAX_ENERGY}`;
    hpMeter.style.width = `${state.hp / MAX_HP * 100}%`;
    energyMeter.style.width = `${state.energy / MAX_ENERGY * 100}%`;

    stepsValue.textContent = String(state.steps);
    safeValue.textContent = String(Math.max(0, SAFE_STEPS - state.steps));
    chanceValue.textContent = state.steps < SAFE_STEPS ? "0%" : "35%";
    $("#battle-player-hp").textContent = `HP ${state.hp} / ${MAX_HP}`;
  }

  function setMessage(text) {
    message.textContent = text;
  }

  function move(dx, dy) {
    if (state.inBattle) return;

    const nextX = state.x + dx;
    const nextY = state.y + dy;

    // The outer ring blocks movement.
    if (nextX < 1 || nextX > COLUMNS - 2 || nextY < 1 || nextY > ROWS - 2) {
      setMessage("Dense trees block this path. Try another direction.");
      return;
    }

    state.x = nextX;
    state.y = nextY;
    state.steps += 1;
    state.minutes += 30;
    render();

    if (state.steps <= SAFE_STEPS) {
      const remaining = SAFE_STEPS - state.steps;
      setMessage(remaining > 0
        ? `You move deeper into the forest. ${remaining} safe step${remaining === 1 ? "" : "s"} remaining.`
        : "The quiet path ends here. From your next step onward, creatures may appear.");
      return;
    }

    // A 35% encounter roll happens after every successful step beyond step five.
    if (Math.random() < ENCOUNTER_CHANCE) {
      startBattle();
    } else {
      setMessage("You hear branches shifting nearby, but nothing reveals itself. Keep exploring.");
    }
  }

  function rest() {
    if (state.inBattle) return;

    if (state.hp === MAX_HP && state.energy === MAX_ENERGY) {
      setMessage("You are already fully recovered.");
      return;
    }

    state.hp = Math.min(MAX_HP, state.hp + 5);
    state.energy = Math.min(MAX_ENERGY, state.energy + 4);
    state.minutes += 60;

    setMessage("You rest beneath the trees. HP and Energy recover. One hour passes.");
    render();
  }

  function startBattle() {
    const template = enemies[Math.floor(Math.random() * enemies.length)];
    state.enemy = { ...template, currentHp: template.hp };
    state.inBattle = true;
    state.playerTurn = true;

    $("#battle-title").textContent = `${state.enemy.name} appears!`;
    $("#enemy-name").textContent = state.enemy.name;
    $("#enemy-sprite").textContent = state.enemy.icon;
    $("#enemy-hp").textContent = `HP ${state.enemy.currentHp} / ${state.enemy.hp}`;
    $("#battle-log").textContent = `${state.enemy.name} blocks your path. Choose your attack.`;

    $("#battle-overlay").hidden = false;
    $("#battle-actions").hidden = false;
    $("#qte-panel").hidden = true;
    $("#battle-result").hidden = true;

    setMessage("A creature has found you. Prepare for battle!");
    updateBattleButtons();
  }

  function updateBattleButtons() {
    $("#basic-attack").disabled = !state.playerTurn;
    $("#heavy-attack").disabled = !state.playerTurn || state.energy < 2;
    $("#flee-button").disabled = !state.playerTurn;
  }

  function chooseAttack(type) {
    if (!state.inBattle || !state.playerTurn || state.qte) return;

    const heavy = type === "heavy";

    if (heavy && state.energy < 2) {
      $("#battle-log").textContent = "Not enough Energy for Heavy Strike.";
      return;
    }

    if (heavy) state.energy -= 2;

    state.pendingAction = {
      type,
      damage: heavy ? 8 : 5
    };

    render();
    beginQTE("attack");
  }

  function beginQTE(mode) {
    stopQTE();

    $("#battle-actions").hidden = true;
    $("#battle-result").hidden = true;
    $("#qte-panel").hidden = false;

    const attackMode = mode === "attack";

    $("#qte-label").textContent = attackMode
      ? "ATTACK TIMING"
      : "DEFENCE · DODGE TIMING";

    $("#qte-instruction").textContent = attackMode
      ? "Press SPACE when the moving marker enters the highlighted zone."
      : "The enemy attacks! Press SPACE when the moving marker enters the highlighted zone to dodge.";

    $("#qte-button").textContent = "HIT SPACE / TAP HERE";
    $("#qte-countdown").textContent = "GET READY";

    const marker = $("#timing-marker");
    const target = $("#timing-target");

    const targetStart = attackMode ? 42 : 63;

    target.style.left = `${targetStart}%`;
    target.style.width = "16%";
    marker.style.left = "0%";

    state.qte = {
      mode,
      startedAt: performance.now(),
      duration: 2200,
      position: 0,
      speed: 0.09,
      targetStart,
      targetEnd: targetStart + 16,
      resolved: false
    };

    const animate = (now) => {
      if (!state.qte || state.qte.resolved) return;

      const q = state.qte;
      const elapsed = now - q.startedAt;
      const raw = (elapsed * q.speed) % 200;

      q.position = raw <= 100 ? raw : 200 - raw;
      marker.style.left = `${q.position}%`;

      const remaining = Math.max(0, q.duration - elapsed);
      $("#qte-countdown").textContent = `${(remaining / 1000).toFixed(1)}s`;

      if (elapsed >= q.duration) {
        resolveQTE(false);
        return;
      }

      state.qteAnimation = requestAnimationFrame(animate);
    };

    state.qteAnimation = requestAnimationFrame(animate);
  }

  function stopQTE() {
    if (state.qteAnimation) {
      cancelAnimationFrame(state.qteAnimation);
    }

    state.qteAnimation = null;

    if (state.qteTimer) {
      clearTimeout(state.qteTimer);
    }

    state.qteTimer = null;
  }

  function hitQTE() {
    if (!state.qte || state.qte.resolved) return;

    const position = state.qte.position;
    const success = position >= state.qte.targetStart &&
      position <= state.qte.targetEnd;

    resolveQTE(success);
  }

  function resolveQTE(success) {
    if (!state.qte || state.qte.resolved) return;

    const mode = state.qte.mode;
    state.qte.resolved = true;

    stopQTE();
    $("#qte-panel").hidden = true;

    if (mode === "attack") {
      if (success) {
        const damage = state.pendingAction.damage;

        state.enemy.currentHp = Math.max(
          0,
          state.enemy.currentHp - damage
        );

        $("#battle-log").textContent =
          `Perfect timing! Lucius deals ${damage} damage.`;

        $("#enemy-hp").textContent =
          `HP ${state.enemy.currentHp} / ${state.enemy.hp}`;
      } else {
        $("#battle-log").textContent =
          "Too early or too late! Your attack misses. Your turn is over.";
      }

      state.pendingAction = null;

      if (state.enemy.currentHp <= 0) {
        finishBattle(true);
      } else {
        state.playerTurn = false;
        window.setTimeout(enemyTurn, 850);
      }

      return;
    }

    if (success) {
      $("#battle-log").textContent =
        "You dodge the attack! No damage taken.";
    } else {
      const damage = state.enemy.damage;

      state.hp = Math.max(0, state.hp - damage);

      $("#battle-log").textContent =
        `Dodge failed. ${state.enemy.name} deals ${damage} damage.`;
    }

    render();

    if (state.hp <= 0) {
      finishBattle(false, "Lucius has fallen. The journey ends here.");
      return;
    }

    state.playerTurn = true;

    window.setTimeout(() => {
      $("#battle-log").textContent += " Your turn. Choose an attack.";
      $("#battle-actions").hidden = false;
      updateBattleButtons();
    }, 900);
  }

  function enemyTurn() {
    if (!state.inBattle || !state.enemy) return;

    $("#battle-log").textContent =
      `${state.enemy.name} prepares to attack. Get ready to dodge!`;

    beginQTE("dodge");
  }

  function finishBattle(victory, customText = "") {
    stopQTE();

    $("#qte-panel").hidden = true;
    $("#battle-actions").hidden = true;
    $("#battle-result").hidden = false;

    if (victory) {
      state.energy = Math.min(MAX_ENERGY, state.energy + 1);
      state.minutes += 30;
      state.lastBattleResult =
        `${state.enemy.name} is defeated. You recover 1 Energy.`;
    } else {
      state.lastBattleResult = customText || "You were defeated.";
    }

    $("#battle-result-text").textContent = state.lastBattleResult;
    $("#continue-battle").textContent =
      victory ? "Return to forest" : "Restart journey";

    render();
  }

  function closeBattle() {
    $("#battle-overlay").hidden = true;

    state.inBattle = false;
    state.enemy = null;
    state.qte = null;

    if (state.hp <= 0) {
      state.hp = MAX_HP;
      state.energy = MAX_ENERGY;
      state.x = 5;
      state.y = 4;
      state.steps = 0;
      state.minutes = 360;

      setMessage("A new journey begins. Your first five forest steps are safe.");
    } else {
      setMessage("The forest falls quiet again. Keep moving, but stay alert.");
    }

    render();
  }

  function attemptFlee() {
    if (!state.inBattle || !state.playerTurn) return;

    if (Math.random() < 0.5) {
      $("#battle-log").textContent =
        "You break away and escape into the trees.";

      $("#battle-actions").hidden = true;
      $("#battle-result").hidden = false;
      $("#battle-result-text").textContent =
        "You escaped. The creature remains somewhere in the forest.";
      $("#continue-battle").textContent = "Return to forest";

      state.lastBattleResult = "escaped";
    } else {
      $("#battle-log").textContent =
        "You cannot get away! The creature attacks.";

      state.playerTurn = false;
      window.setTimeout(enemyTurn, 700);
    }
  }

  document.addEventListener("keydown", (event) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(
      document.activeElement?.tagName
    )) return;

    const key = event.key.toLowerCase();

    if (state.inBattle) {
      if (key === " " && state.qte) {
        event.preventDefault();
        hitQTE();
      } else if (key === "1") {
        chooseAttack("quick");
      } else if (key === "2") {
        chooseAttack("heavy");
      } else if (key === "f") {
        attemptFlee();
      }

      return;
    }

    const directions = {
      w: [0, -1],
      arrowup: [0, -1],
      s: [0, 1],
      arrowdown: [0, 1],
      a: [-1, 0],
      arrowleft: [-1, 0],
      d: [1, 0],
      arrowright: [1, 0]
    };

    if (directions[key]) {
      event.preventDefault();
      move(...directions[key]);
    }

    if (key === "r") rest();
    if (key === "i") window.location.href = "./inventory.html";
  });

  $("#rest-button")?.addEventListener("click", rest);
  $("#basic-attack")?.addEventListener("click", () => chooseAttack("quick"));
  $("#heavy-attack")?.addEventListener("click", () => chooseAttack("heavy"));
  $("#flee-button")?.addEventListener("click", attemptFlee);
  $("#qte-button")?.addEventListener("click", hitQTE);
  $("#continue-battle")?.addEventListener("click", closeBattle);

  render();
})();
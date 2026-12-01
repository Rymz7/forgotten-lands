// Small frontend interactions for the Forgotten Lands prototype.
// No passwords or account details are saved by this script.

document.querySelectorAll('input[type="range"]').forEach((range) => {
  const output = range.parentElement.querySelector('output');
  if (!output) return;
  const update = () => { output.value = `${range.value}%`; output.textContent = `${range.value}%`; };
  range.addEventListener('input', update);
  update();
});

document.querySelectorAll('.demo-form').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const message = form.querySelector('.form-message');
    const password = form.querySelector('[name="password"]');
    const confirm = form.querySelector('[name="confirmPassword"]');
    if (password && confirm && password.value !== confirm.value) {
      message.textContent = 'The passwords do not match.';
      message.classList.add('message-error');
      return;
    }
    message.textContent = 'This is a frontend demo. Account authentication is not connected yet.';
    message.classList.remove('message-error');
  });
});

const startGuest = document.querySelector('#start-guest');
if (startGuest) {
  startGuest.addEventListener('click', () => {
    try { localStorage.setItem('fl_guest_session', 'active'); } catch (error) { /* Browser storage may be disabled. */ }
    window.location.href = './game.html';
  });
}

// Lightweight prison-cell movement demo. This is a UI prototype, not the full RPG engine.
const mapGrid = document.querySelector('#map-grid');
if (mapGrid) {
  const token = document.querySelector('#player-token');
  const clock = document.querySelector('#game-clock');
  const message = document.querySelector('#game-message');
  const hpValue = document.querySelector('#hp-value');
  const energyValue = document.querySelector('#energy-value');
  const hpMeter = document.querySelector('#hp-meter');
  const energyMeter = document.querySelector('#energy-meter');
  let x = 2, y = 3, minutes = 360, hp = 8, energy = 8;
  const columns = 7, rows = 7;
  const walls = new Set(['0,0','1,0','2,0','3,0','4,0','5,0','6,0','0,1','6,1','0,2','6,2','0,3','6,3','0,4','6,4','0,5','6,5','0,6','1,6','2,6','3,6','4,6','5,6','6,6']);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const tile = document.createElement('div');
      tile.className = `map-tile ${walls.has(`${col},${row}`) ? 'wall-tile' : ''}`;
      mapGrid.appendChild(tile);
    }
  }
  const render = () => {
    token.style.left = `${(x + 0.5) / columns * 100}%`;
    token.style.top = `${(y + 0.5) / rows * 100}%`;
    const hour = Math.floor(minutes / 60) % 24;
    const minute = minutes % 60;
    const suffix = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    clock.textContent = `${String(displayHour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${suffix}`;
    hpValue.textContent = `${hp} / 8`;
    energyValue.textContent = `${energy} / 8`;
    hpMeter.style.width = `${hp / 8 * 100}%`;
    energyMeter.style.width = `${energy / 8 * 100}%`;
  };
  const move = (dx, dy) => {
    const nx = x + dx, ny = y + dy;
    if (nx < 1 || nx > columns - 2 || ny < 1 || ny > rows - 2) {
      message.textContent = 'The stone walls block your way.';
      return;
    }
    if (energy <= 0) {
      message.textContent = 'You are exhausted. Rest before moving again.';
      return;
    }
    x = nx; y = ny; minutes += 30; energy = Math.max(0, energy - 1);
    message.textContent = 'You carefully cross the cold stone floor. Time advances by 30 minutes.';
    render();
  };
  document.addEventListener('keydown', (event) => {
    if (['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)) return;
    const key = event.key.toLowerCase();
    const directions = { w:[0,-1], arrowup:[0,-1], s:[0,1], arrowdown:[0,1], a:[-1,0], arrowleft:[-1,0], d:[1,0], arrowright:[1,0] };
    if (directions[key]) { event.preventDefault(); move(...directions[key]); }
    if (key === 'e') interact();
    if (key === 'r') rest();
    if (key === 'i') window.location.href = './inventory.html';
  });
  function interact() { message.textContent = 'You inspect the cell door. It is locked. There may be another way out.'; }
  function rest() { energy = 8; minutes += 60; message.textContent = 'You take a moment to recover. One hour passes.'; render(); }
  document.querySelector('#interact-button')?.addEventListener('click', interact);
  document.querySelector('#rest-button')?.addEventListener('click', rest);
  render();
}

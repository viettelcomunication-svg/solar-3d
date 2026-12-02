(function () {
  'use strict';

  const STORAGE_KEY = 'solar-studio-design-v1';
  const EDGE_MARGIN = 0.05; // Keep a small practical clearance from roof edges.
  const PANEL_GAP = 0.02; // Requested 2 cm clear gap between adjacent panels.
  const defaults = {
    roofs: [{ id: 'roof-1', width: 8, length: 10, height: 3.2, tilt: 25, panelCount: 12 }],
    panelW: 1.13, panelL: 2.27, desired: 12, panels: [], view: '2d', zoom: 1
  };
  let state = loadState();
  let selectedId = null;
  let dragState = null;
  let viewYaw = -0.58;
  let viewPitch = 0.53;
  const svg = document.getElementById('scene');
  const NS = 'http://www.w3.org/2000/svg';
  const colors = ['#7fa77a', '#8caeb1', '#c4a878', '#a28eb8', '#d08c72', '#74a6a0'];

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.roofs) && saved.roofs.length) {
        const roofs = saved.roofs.map((r, i) => ({
          id: String(r.id || `roof-${i + 1}`), width: positive(r.width, 8), length: positive(r.length, 10),
          height: positive(r.height, 3.2), tilt: clamp(Number(r.tilt) || 25, 0, 60),
          panelCount: Math.max(0, Math.floor(Number(r.panelCount) || 0))
        }));
        // Upgrade existing saved designs: retain the current per-roof distribution.
        if (Array.isArray(saved.panels)) roofs.forEach(roof => {
          if (!Number.isFinite(Number((saved.roofs.find(r => String(r.id) === roof.id) || {}).panelCount))) {
            roof.panelCount = saved.panels.filter(p => p.roofId === roof.id).length;
          }
        });
        return { ...defaults, ...saved, roofs, panels: Array.isArray(saved.panels) ? saved.panels : [] };
      }
    } catch (_) { /* Start with the sample design if browser storage is unavailable. */ }
    return JSON.parse(JSON.stringify(defaults));
  }
  function positive(value, fallback) { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : fallback; }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {} }
  function esc(value) { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function makeId() { return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
  function roofById(id) { return state.roofs.find(r => r.id === id); }
  function panelSize() { return { w: positive(state.panelW, 1.13), l: positive(state.panelL, 2.27) }; }
  function perRoofCountsEnabled() { return state.roofs.length > 2; }

  function buildRoofCards() {
    const host = document.getElementById('roofList');
    document.getElementById('roofCount').textContent = `${state.roofs.length} mặt mái`;
    host.innerHTML = state.roofs.map((roof, index) => {
      const color = colors[index % colors.length];
      const countField = perRoofCountsEnabled()
        ? `<div class="field roof-panel-count"><label>Số tấm pin trên mái ${index + 1}</label><div class="number-wrap"><input type="number" min="0" max="500" step="1" value="${Math.floor(roof.panelCount || 0)}" data-roof="${esc(roof.id)}" data-prop="panelCount" aria-label="Số lượng tấm pin mặt mái ${index + 1}"><span class="unit">tấm</span></div></div>`
        : '';
      return `<article class="roof-card" data-roof-card="${esc(roof.id)}">
        <div class="roof-card-head"><span class="roof-name"><i class="roof-dot" style="background:${color}"></i>Mặt mái ${index + 1}</span>
        ${state.roofs.length > 1 ? `<button class="btn btn-icon" type="button" data-remove-roof="${esc(roof.id)}" aria-label="Xóa mặt mái ${index + 1}" title="Xóa mặt mái">×</button>` : ''}</div>
        <div class="roof-fields">
          <div class="field"><label>Chiều rộng</label><div class="number-wrap"><input type="number" min="1" max="100" step="0.1" value="${roof.width}" data-roof="${esc(roof.id)}" data-prop="width" aria-label="Chiều rộng mặt mái ${index + 1}"><span class="unit">m</span></div></div>
          <div class="field"><label>Chiều dài</label><div class="number-wrap"><input type="number" min="1" max="100" step="0.1" value="${roof.length}" data-roof="${esc(roof.id)}" data-prop="length" aria-label="Chiều dài mặt mái ${index + 1}"><span class="unit">m</span></div></div>
          <div class="field"><label>Độ nghiêng</label><div class="number-wrap"><input type="number" min="0" max="60" step="1" value="${roof.tilt}" data-roof="${esc(roof.id)}" data-prop="tilt" aria-label="Độ nghiêng mặt mái ${index + 1}"><span class="unit">°</span></div></div>
          <div class="field"><label>Chiều cao mép</label><div class="number-wrap"><input type="number" min="0.5" max="30" step="0.1" value="${roof.height}" data-roof="${esc(roof.id)}" data-prop="height" aria-label="Chiều cao mặt mái ${index + 1}"><span class="unit">m</span></div></div>
          ${countField}
        </div><div class="roof-meta" data-roof-meta="${esc(roof.id)}">— tấm được bố trí</div>
      </article>`;
    }).join('');
    const totalField = document.querySelector('.panel-count');
    if (totalField) totalField.hidden = perRoofCountsEnabled();
    const hint = document.querySelector('.common-card .hint');
    if (hint) hint.textContent = perRoofCountsEnabled()
      ? 'Nhập số lượng riêng cho từng mái. Công cụ sẽ tự xếp pin theo cả hai hướng, với khe hở 2 cm và khoảng lùi 5 cm ở mép mái.'
      : 'Nhập tổng số lượng pin cần bố trí. Công cụ thử cả hai hướng đặt pin, dùng khe hở 2 cm và khoảng lùi 5 cm ở mép mái.';
  }

  function updateInputs() {
    document.getElementById('panelW').value = state.panelW;
    document.getElementById('panelL').value = state.panelL;
    document.getElementById('panelCount').value = state.desired;
    document.getElementById('tilt').value = state.roofs[0].tilt;
    document.getElementById('tiltValue').textContent = state.roofs[0].tilt;
  }

  function roofCenters() {
    const total = state.roofs.reduce((sum, r) => sum + r.width, 0) + Math.max(0, state.roofs.length - 1) * 1.1;
    let x = -total / 2;
    const maxLength = Math.max(...state.roofs.map(r => r.length));
    return state.roofs.map(r => {
      const center = x + r.width / 2;
      x += r.width + 1.1;
      return { ...r, cx: center, cz: 0, maxLength };
    });
  }

  // Pack from one roof corner, keeping a 2 cm gap between panels and 5 cm edge clearance.
  function candidatesForRoof(roof) {
    const { w, l } = panelSize();
    function grid(panelW, panelL, rotated) {
      const usableW = roof.width - EDGE_MARGIN * 2;
      const usableL = roof.length - EDGE_MARGIN * 2;
      const cols = Math.floor((usableW + PANEL_GAP + 1e-9) / (panelW + PANEL_GAP));
      const rows = Math.floor((usableL + PANEL_GAP + 1e-9) / (panelL + PANEL_GAP));
      if (cols <= 0 || rows <= 0) return [];
      const slots = [];
      const startX = -roof.width / 2 + EDGE_MARGIN + panelW / 2;
      const startZ = -roof.length / 2 + EDGE_MARGIN + panelL / 2;
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        slots.push({ roofId: roof.id, x: startX + col * (panelW + PANEL_GAP), z: startZ + row * (panelL + PANEL_GAP), rotated, w: panelW, l: panelL });
      }
      return slots;
    }
    const portrait = grid(w, l, false), landscape = grid(l, w, true);
    if (landscape.length > portrait.length) return landscape;
    if (portrait.length > landscape.length) return portrait;
    // On a capacity tie, choose the orientation with less unused roof area at the far edges.
    if (!portrait.length) return portrait;
    const waste = slots => {
      const last = slots[slots.length - 1];
      return (roof.width / 2 - (last.x + last.w / 2)) + (roof.length / 2 - (last.z + last.l / 2));
    };
    return waste(landscape) < waste(portrait) ? landscape : portrait;
  }

  function autoLayout() {
    const roofs = roofCenters();
    const slotsByRoof = roofs.map(roof => ({ roof, slots: candidatesForRoof(roof) }));
    const placements = [];
    if (perRoofCountsEnabled()) {
      slotsByRoof.forEach(({ roof, slots }) => {
        const wanted = Math.max(0, Math.floor(Number(roof.panelCount) || 0));
        slots.slice(0, Math.min(wanted, slots.length)).forEach(slot => placements.push(slot));
      });
    } else {
      let remaining = Math.max(0, Math.floor(Number(state.desired) || 0));
      slotsByRoof.forEach(({ slots }) => {
        const take = Math.min(remaining, slots.length);
        placements.push(...slots.slice(0, take));
        remaining -= take;
      });
    }
    state.panels = placements.map(slot => ({ id: makeId(), roofId: slot.roofId, x: slot.x, z: slot.z, rotated: slot.rotated }));
    selectedId = null;
    save();
    render();
  }

  function svgEl(name, attrs, parent = svg) {
    const el = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, String(value)));
    parent.appendChild(el);
    return el;
  }

  function sceneScale() {
    const roofs = roofCenters();
    const width = Math.max(...roofs.map(r => r.cx + r.width / 2)) - Math.min(...roofs.map(r => r.cx - r.width / 2));
    const depth = Math.max(...roofs.map(r => r.length));
    const base = Math.min(67, 690 / Math.max(width, 1), 405 / Math.max(depth, 1));
    return base * state.zoom;
  }

  function draw2D() {
    const roofs = roofCenters(), scale = sceneScale();
    const originX = 500, originY = 322;
    const project = (x, z) => ({ x: originX + x * scale, y: originY + z * scale });
    svg.innerHTML = '';
    const defs = svgEl('defs', {});
    const shadow = svgEl('filter', { id: 'roofShadow', x: '-20%', y: '-20%', width: '140%', height: '150%' }, defs);
    svgEl('feDropShadow', { dx: 0, dy: 5, stdDeviation: 5, 'flood-color': '#415345', 'flood-opacity': '.12' }, shadow);
    roofs.forEach((roof, index) => {
      const x1 = roof.cx - roof.width / 2, z1 = -roof.length / 2;
      const p = project(x1, z1), color = colors[index % colors.length];
      svgEl('rect', { x: p.x, y: p.y, width: roof.width * scale, height: roof.length * scale, rx: 5, fill: '#e9eee5', stroke: color, 'stroke-width': 2, filter: 'url(#roofShadow)' });
      const label = svgEl('text', { x: p.x + 10, y: p.y + 17, fill: '#66766a', 'font-size': 11, 'font-weight': 700 });
      label.textContent = `MÁI ${index + 1} · ${roof.width} × ${roof.length} m`;
      for (let i = 1; i < 4; i++) {
        const y = p.y + roof.length * scale * i / 4;
        svgEl('line', { x1: p.x + 1, y1: y, x2: p.x + roof.width * scale - 1, y2: y, stroke: '#d9e1d6', 'stroke-width': 1, 'stroke-dasharray': '3 5' });
      }
      svgEl('text', { x: p.x + roof.width * scale / 2, y: p.y + roof.length * scale + 19, fill: '#95a096', 'font-size': 10, 'text-anchor': 'middle' }).textContent = `${roof.tilt}°`;
    });
    state.panels.forEach((panel, index) => {
      const roof = roofs.find(r => r.id === panel.roofId);
      if (!roof) return;
      const size = panelSize(), w = panel.rotated ? size.l : size.w, l = panel.rotated ? size.w : size.l;
      const c = project(roof.cx + panel.x, panel.z);
      const rect = svgEl('rect', { x: c.x - w * scale / 2, y: c.y - l * scale / 2, width: w * scale, height: l * scale, rx: 3, fill: panel.id === selectedId ? '#1d6096' : '#1d4964', stroke: panel.id === selectedId ? '#d2ed65' : '#91c0ce', 'stroke-width': panel.id === selectedId ? 3 : 1.2, class: `panel-shape${panel.id === selectedId ? ' selected' : ''}`, 'data-panel': panel.id });
      rect.style.filter = 'drop-shadow(0 2px 2px #1d344522)';
      for (let i = 1; i <= 2; i++) svgEl('line', { x1: c.x - w * scale / 2 + w * scale * i / 3, y1: c.y - l * scale / 2 + 2, x2: c.x - w * scale / 2 + w * scale * i / 3, y2: c.y + l * scale / 2 - 2, stroke: '#8eb8c3', 'stroke-width': .65, 'pointer-events': 'none' });
      svgEl('text', { x: c.x, y: c.y + 3, fill: '#dff1f4', 'font-size': Math.max(8, Math.min(11, scale * .16)), 'font-weight': 700, 'text-anchor': 'middle', 'pointer-events': 'none' }).textContent = String(index + 1);
    });
    svgEl('text', { x: 500, y: 610, fill: '#9aa59b', 'font-size': 10, 'text-anchor': 'middle' }).textContent = 'Sơ đồ mặt bằng · Kích thước và vị trí được thể hiện tương đối';
  }

  function draw3D() {
    const roofs = roofCenters(), scale = sceneScale() * .76;
    svg.innerHTML = '';
    const cy = Math.cos(viewYaw), sy = Math.sin(viewYaw), cp = Math.cos(viewPitch), sp = Math.sin(viewPitch);
    const project = (x, y, z) => {
      const rx = x * cy - z * sy, rz = x * sy + z * cy;
      const py = y * cp - rz * sp;
      const depth = y * sp + rz * cp;
      return { x: 500 + rx * scale, y: 340 - py * scale + depth * scale * .035, d: depth };
    };
    const polygon = (points, fill, stroke, attrs = {}) => svgEl('polygon', { points: points.map(p => `${p.x},${p.y}`).join(' '), fill, stroke, 'stroke-width': 1.2, ...attrs });
    const faces = [];
    roofs.forEach((roof, index) => {
      const x0 = roof.cx - roof.width / 2, x1 = roof.cx + roof.width / 2;
      const z0 = -roof.length / 2, z1 = roof.length / 2;
      const ridgeRise = Math.tan(roof.tilt * Math.PI / 180) * roof.length / 2;
      const elevation = z => roof.height + (z + roof.length / 2) / roof.length * ridgeRise;
      const c = colors[index % colors.length];
      const a = project(x0, elevation(z0), z0), b = project(x1, elevation(z0), z0), d = project(x0, elevation(z1), z1), e = project(x1, elevation(z1), z1);
      const a0 = project(x0, 0, z0), b0 = project(x1, 0, z0), d0 = project(x0, 0, z1), e0 = project(x1, 0, z1);
      faces.push({ d: (a0.d + b0.d + e.d + e0.d) / 4, points: [a0, b0, e, e0], fill: '#9aab9a', stroke: '#809181' });
      faces.push({ d: (b0.d + b.d + e.d + e0.d) / 4, points: [b0, b, e, e0], fill: '#829582', stroke: '#718571' });
      faces.push({ d: (a.d + b.d + e.d + d.d) / 4, points: [a, b, e, d], fill: index % 2 ? '#c1d0bb' : '#cbd8c3', stroke: c });
      const center = project(roof.cx, (elevation(z0) + elevation(z1)) / 2 + .08, 0);
      svgEl('text', { x: center.x, y: center.y, fill: '#5e725f', 'font-size': 11, 'font-weight': 800, 'text-anchor': 'middle', 'pointer-events': 'none' }).textContent = `MÁI ${index + 1}`;
    });
    faces.sort((a, b) => b.d - a.d).forEach(face => polygon(face.points, face.fill, face.stroke));
    const objects = state.panels.map((panel, index) => {
      const roof = roofs.find(r => r.id === panel.roofId); if (!roof) return null;
      const size = panelSize(), w = panel.rotated ? size.l : size.w, l = panel.rotated ? size.w : size.l;
      const z = panel.z, slope = roof.tilt * Math.PI / 180;
      const surfaceY = roof.height + (z + roof.length / 2) / roof.length * (Math.tan(slope) * roof.length / 2) + .08;
      const along = panel.rotated ? w : l, across = panel.rotated ? l : w;
      const dz = along * Math.cos(slope) / 2, dy = along * Math.sin(slope) / 2;
      const corners = [
        project(roof.cx + panel.x - across / 2, surfaceY - dy, z - dz),
        project(roof.cx + panel.x + across / 2, surfaceY - dy, z - dz),
        project(roof.cx + panel.x + across / 2, surfaceY + dy, z + dz),
        project(roof.cx + panel.x - across / 2, surfaceY + dy, z + dz)
      ];
      return { d: corners.reduce((sum, p) => sum + p.d, 0) / 4, corners, panel, index };
    }).filter(Boolean).sort((a, b) => b.d - a.d);
    objects.forEach(({ corners, panel, index }) => {
      polygon(corners, panel.id === selectedId ? '#1d6096' : '#1d4964', panel.id === selectedId ? '#d2ed65' : '#a9d2dc', { class: `panel-shape${panel.id === selectedId ? ' selected' : ''}`, 'data-panel': panel.id });
      const center = corners.reduce((acc, p) => ({ x: acc.x + p.x / 4, y: acc.y + p.y / 4 }), { x: 0, y: 0 });
      svgEl('text', { x: center.x, y: center.y + 3, fill: '#e7f2f3', 'font-size': 9, 'text-anchor': 'middle', 'pointer-events': 'none' }).textContent = String(index + 1);
    });
    svgEl('text', { x: 500, y: 610, fill: '#9aa59b', 'font-size': 10, 'text-anchor': 'middle' }).textContent = 'Phối cảnh 3D · Kéo nền để xoay góc nhìn';
  }

  function requestedTotal() {
    return perRoofCountsEnabled()
      ? state.roofs.reduce((sum, roof) => sum + Math.max(0, Math.floor(Number(roof.panelCount) || 0)), 0)
      : Math.max(0, Math.floor(Number(state.desired) || 0));
  }

  function render() {
    const size = panelSize();
    if (state.view === '3d') draw3D(); else draw2D();
    const area = state.panels.length * size.w * size.l;
    const roofArea = state.roofs.reduce((sum, r) => sum + r.width * r.length, 0);
    document.getElementById('statPanels').textContent = state.panels.length;
    document.getElementById('statArea').textContent = area.toFixed(2);
    document.getElementById('statPower').textContent = (area * 0.21).toFixed(2);
    document.getElementById('statRoofArea').textContent = roofArea.toFixed(2);
    document.getElementById('viewTitle').textContent = state.view === '2d' ? 'Mặt bằng 2D' : 'Phối cảnh 3D';
    document.getElementById('sceneHint').textContent = state.view === '2d' ? 'Kéo tấm pin để điều chỉnh vị trí · Chọn pin để xóa' : 'Kéo nền để xoay góc nhìn · Chọn pin để xóa';
    document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === state.view));
    const counts = Object.fromEntries(state.roofs.map(r => [r.id, 0]));
    state.panels.forEach(p => { if (counts[p.roofId] !== undefined) counts[p.roofId]++; });
    state.roofs.forEach(r => {
      const el = document.querySelector(`[data-roof-meta="${r.id}"]`);
      if (el) el.textContent = perRoofCountsEnabled() ? `${counts[r.id]} / ${r.panelCount || 0} tấm được bố trí` : `${counts[r.id]} tấm được bố trí`;
    });
    const selected = state.panels.find(p => p.id === selectedId);
    document.getElementById('selectionLabel').textContent = selected ? `Đã chọn pin ${state.panels.indexOf(selected) + 1}` : 'Chưa chọn tấm pin';
    document.getElementById('deletePanelBtn').disabled = !selected;
    document.getElementById('canvasStatus').textContent = `${state.roofs.length} mặt mái · ${state.panels.length} tấm pin · khe hở 2 cm`;
    const wanted = requestedTotal();
    const notice = document.getElementById('notice');
    if (state.panels.length < wanted) {
      notice.className = 'notice show warn';
      notice.textContent = perRoofCountsEnabled()
        ? `Một hoặc nhiều mái không đủ chỗ: đã bố trí ${state.panels.length}/${wanted} tấm theo số lượng yêu cầu. Thử giảm số tấm hoặc tăng kích thước mái.`
        : `Có thể bố trí ${state.panels.length}/${wanted} tấm theo thông số hiện tại. Hãy tăng kích thước mái, giảm kích thước tấm hoặc giảm số lượng mong muốn.`;
    } else {
      notice.className = 'notice show good';
      notice.textContent = `Đã bố trí đủ ${state.panels.length} tấm pin, cách nhau 2 cm và chừa 5 cm ở mép mái. Công suất tham khảo dùng mức 210 W/m².`;
    }
    save();
  }

  function onRoofInput(event) {
    const input = event.target;
    if (!input.matches('[data-roof][data-prop]')) return;
    const roof = roofById(input.dataset.roof); if (!roof) return;
    const prop = input.dataset.prop, value = Number(input.value);
    if (!Number.isFinite(value)) return;
    if (prop === 'panelCount') {
      roof.panelCount = clamp(Math.floor(value), 0, 500);
      autoLayout();
      return;
    }
    roof[prop] = clamp(value, prop === 'tilt' ? 0 : prop === 'height' ? .5 : 1, prop === 'tilt' ? 60 : 100);
    if (prop === 'width' || prop === 'length') autoLayout();
    else render();
  }

  document.getElementById('roofList').addEventListener('input', onRoofInput);
  document.getElementById('roofList').addEventListener('click', event => {
    const button = event.target.closest('[data-remove-roof]'); if (!button) return;
    const id = button.dataset.removeRoof;
    state.roofs = state.roofs.filter(r => r.id !== id);
    state.panels = state.panels.filter(p => p.roofId !== id);
    if (!state.roofs.length) state.roofs.push({ id: makeId(), width: 8, length: 10, height: 3.2, tilt: 25, panelCount: 0 });
    selectedId = null; buildRoofCards(); autoLayout();
  });
  document.getElementById('addRoofBtn').addEventListener('click', () => {
    const last = state.roofs[state.roofs.length - 1];
    state.roofs.push({ id: makeId(), width: last.width, length: last.length, height: last.height, tilt: last.tilt, panelCount: 0 });
    buildRoofCards();
    // A newly enabled per-roof mode begins with the existing layout's actual per-roof counts.
    if (perRoofCountsEnabled()) state.roofs.forEach(roof => { roof.panelCount = state.panels.filter(p => p.roofId === roof.id).length; });
    buildRoofCards(); autoLayout();
  });
  document.getElementById('panelW').addEventListener('input', e => {
    const n = Number(e.target.value);
    if (n > 0 && n <= 3) { state.panelW = n; autoLayout(); }
  });
  document.getElementById('panelL').addEventListener('input', e => {
    const n = Number(e.target.value);
    if (n > 0 && n <= 5) { state.panelL = n; autoLayout(); }
  });
  document.getElementById('panelCount').addEventListener('input', e => {
    const n = Number(e.target.value);
    if (Number.isFinite(n) && n >= 0) { state.desired = Math.min(500, Math.floor(n)); autoLayout(); }
  });
  document.getElementById('tilt').addEventListener('input', e => {
    const value = Number(e.target.value); state.roofs.forEach(r => { r.tilt = value; });
    document.getElementById('tiltValue').textContent = value;
    document.querySelectorAll('[data-prop="tilt"]').forEach(input => { input.value = value; });
    render();
  });
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => { state.view = button.dataset.view; render(); }));
  document.getElementById('autoLayoutBtn').addEventListener('click', autoLayout);
  document.getElementById('resetBtn').addEventListener('click', () => {
    state = JSON.parse(JSON.stringify(defaults)); selectedId = null; buildRoofCards(); updateInputs(); autoLayout();
  });
  document.getElementById('addPanelBtn').addEventListener('click', () => {
    const roofList = roofCenters(), size = panelSize();
    for (const roof of roofList) {
      const slots = candidatesForRoof(roof);
      const occupied = state.panels.filter(p => p.roofId === roof.id);
      const free = slots.find(slot => !occupied.some(p => Math.abs(p.x - slot.x) < .02 && Math.abs(p.z - slot.z) < .02));
      if (free) {
        state.panels.push({ id: makeId(), roofId: roof.id, x: free.x, z: free.z, rotated: free.rotated });
        if (perRoofCountsEnabled()) {
          const target = roofById(roof.id); target.panelCount = Math.max(Number(target.panelCount) || 0, occupied.length + 1);
          const input = document.querySelector(`[data-roof="${roof.id}"][data-prop="panelCount"]`); if (input) input.value = target.panelCount;
        } else {
          state.desired = Math.max(Number(state.desired) || 0, state.panels.length);
          document.getElementById('panelCount').value = state.desired;
        }
        selectedId = state.panels[state.panels.length - 1].id; render(); return;
      }
    }
    document.getElementById('canvasStatus').textContent = 'Không còn vị trí trống phù hợp trên mái';
  });
  document.getElementById('deletePanelBtn').addEventListener('click', () => {
    if (!selectedId) return;
    const deleted = state.panels.find(p => p.id === selectedId);
    state.panels = state.panels.filter(p => p.id !== selectedId); selectedId = null;
    if (perRoofCountsEnabled() && deleted) {
      const roof = roofById(deleted.roofId);
      if (roof) roof.panelCount = state.panels.filter(p => p.roofId === roof.id).length;
      buildRoofCards();
    } else {
      state.desired = state.panels.length; document.getElementById('panelCount').value = state.desired;
    }
    render();
  });
  document.getElementById('zoomIn').addEventListener('click', () => { state.zoom = clamp(state.zoom * 1.15, .55, 2.4); render(); });
  document.getElementById('zoomOut').addEventListener('click', () => { state.zoom = clamp(state.zoom / 1.15, .55, 2.4); render(); });

  function pointerToSvg(event) {
    const p = svg.createSVGPoint(); p.x = event.clientX; p.y = event.clientY;
    const m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 500, y: 325 };
  }
  svg.addEventListener('pointerdown', event => {
    const target = event.target.closest('[data-panel]');
    if (target) {
      const panel = state.panels.find(p => p.id === target.dataset.panel); if (!panel) return;
      selectedId = panel.id;
      if (state.view === '2d') {
        const pt = pointerToSvg(event), roofs = roofCenters(), scale = sceneScale();
        dragState = { id: panel.id, startX: pt.x, startY: pt.y, x: panel.x, z: panel.z, roof: roofs.find(r => r.id === panel.roofId), scale };
        svg.setPointerCapture(event.pointerId);
      }
      render(); event.stopPropagation(); return;
    }
    if (state.view === '3d') dragState = { rotate: true, x: event.clientX, y: event.clientY };
    else selectedId = null;
  });
  svg.addEventListener('pointermove', event => {
    if (!dragState) return;
    if (dragState.rotate) {
      const dx = event.clientX - dragState.x, dy = event.clientY - dragState.y;
      dragState.x = event.clientX; dragState.y = event.clientY;
      viewYaw += dx * .008; viewPitch = clamp(viewPitch + dy * .006, .16, 1.15); render(); return;
    }
    if (state.view !== '2d' || !dragState.roof) return;
    const point = pointerToSvg(event), panel = state.panels.find(p => p.id === dragState.id); if (!panel) return;
    const roof = dragState.roof, size = panelSize(), w = panel.rotated ? size.l : size.w, l = panel.rotated ? size.w : size.l;
    const wantedX = dragState.x + (point.x - dragState.startX) / dragState.scale;
    const wantedZ = dragState.z + (point.y - dragState.startY) / dragState.scale;
    const nextX = clamp(wantedX, -roof.width / 2 + EDGE_MARGIN + w / 2, roof.width / 2 - EDGE_MARGIN - w / 2);
    const nextZ = clamp(wantedZ, -roof.length / 2 + EDGE_MARGIN + l / 2, roof.length / 2 - EDGE_MARGIN - l / 2);
    const collision = state.panels.some(other => other.id !== panel.id && other.roofId === panel.roofId &&
      Math.abs(other.x - nextX) < ((other.rotated ? size.l : size.w) + w) / 2 + PANEL_GAP - 1e-6 &&
      Math.abs(other.z - nextZ) < ((other.rotated ? size.w : size.l) + l) / 2 + PANEL_GAP - 1e-6);
    if (!collision) { panel.x = nextX; panel.z = nextZ; render(); }
  });
  svg.addEventListener('pointerup', () => { dragState = null; save(); });
  svg.addEventListener('pointercancel', () => { dragState = null; });
  svg.addEventListener('click', event => {
    if (event.target === svg || !event.target.closest('[data-panel]')) { selectedId = null; render(); }
  });
  document.addEventListener('keydown', event => {
    if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) document.getElementById('deletePanelBtn').click();
  });

  buildRoofCards(); updateInputs();
  if (!state.panels.length && requestedTotal() > 0) autoLayout(); else render();
})();

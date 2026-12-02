var svg = document.getElementById('scene3d');
var container = document.getElementById('canvas-container');
var roofListContainer = document.getElementById('roofListContainer');

var roofs = new Array(
  { w: 6.0, l: 8.0, h: 3.0, gap: 0.0, panels: 8 },
  { w: 5.0, l: 7.0, h: 4.2, gap: 1.5, panels: 6 }
);

var yaw = 0.65;
var pitch = 0.55;
var zoom = 40;
var panX = 0;
var panY = 20;

function buildRoofCards() {
  document.getElementById('roofCountLabel').textContent = roofs.length;
  var html = '';
  for (var i = 0; i < roofs.length; i++) {
    var r = roofs.at(i);
    var delBtn = roofs.length > 1
      ? '<button type="button" class="btn-del" data-del="' + i + '">Xóa khối</button>'
      : '';
    var gapField = i === 0
      ? '<div class="mini-field"><span>Vị trí khối đầu</span><input type="text" value="Mốc chuẩn (0 m)" disabled style="color:#64748b;"/></div>'
      : '<div class="mini-field"><span>Cách khối #' + i + ' (m)</span><input type="number" step="0.1" min="0" max="50" data-idx="' + i + '" data-prop="gap" value="' + r.gap + '"/></div>';

    html +=
      '<div class="roof-card">' +
        '<div class="roof-card-head">' +
          '<span>Khối mái #' + (i + 1) + '</span>' +
          delBtn +
        '</div>' +
        '<div class="roof-grid">' +
          '<div class="mini-field"><span>Chiều rộng X (m)</span><input type="number" step="0.1" min="1" max="100" data-idx="' + i + '" data-prop="w" value="' + r.w + '"/></div>' +
          '<div class="mini-field"><span>Chiều dài Z (m)</span><input type="number" step="0.1" min="1" max="100" data-idx="' + i + '" data-prop="l" value="' + r.l + '"/></div>' +
          '<div class="mini-field"><span>Chiều cao Y (m)</span><input type="number" step="0.1" min="0.5" max="50" data-idx="' + i + '" data-prop="h" value="' + r.h + '"/></div>' +
          '<div class="mini-field"><span>Số tấm pin trên khối</span><input type="number" step="1" min="0" max="500" data-idx="' + i + '" data-prop="panels" value="' + r.panels + '"/></div>' +
          gapField +
        '</div>' +
      '</div>';
  }
  roofListContainer.innerHTML = html;

  var cardInputs = roofListContainer.querySelectorAll('input');
  for (var k = 0; k < cardInputs.length; k++) {
    if (cardInputs.item(k).type === 'number') {
      cardInputs.item(k).oninput = function () {
        var idx = parseInt(this.getAttribute('data-idx'), 10);
        var prop = this.getAttribute('data-prop');
        var v = parseFloat(this.value);
        if (!isNaN(v)) {
          var targetRoof = roofs.at(idx);
          targetRoof[prop] = prop === 'panels' ? Math.max(0, Math.floor(v)) : v;
          render();
        }
      };
    }
  }

  var delBtns = roofListContainer.querySelectorAll('.btn-del');
  for (var d = 0; d < delBtns.length; d++) {
    delBtns.item(d).onclick = function () {
      var idx = parseInt(this.getAttribute('data-del'), 10);
      roofs.splice(idx, 1);
      buildRoofCards();
      render();
    };
  }
}

document.getElementById('addRoofBtn').onclick = function () {
  var last = roofs.at(roofs.length - 1);
  roofs.push({
    w: last ? last.w : 6.0,
    l: last ? last.l : 8.0,
    h: last ? last.h : 3.0,
    gap: 1.5,
    panels: last ? last.panels : 8
  });
  buildRoofCards();
  render();
};

function project(x, y, z) {
  var cy = Math.cos(yaw), sy = Math.sin(yaw);
  var cp = Math.cos(pitch), sp = Math.sin(pitch);
  var x1 = x * cy - z * sy;
  var z1 = x * sy + z * cy;
  var y2 = y * cp - z1 * sp;
  var z2 = y * sp + z1 * cp;
  var w = container.clientWidth || 800;
  var h = container.clientHeight || 600;
  var scale = (900 / (900 + z2 * 18)) * zoom;
  return {
    x: w / 2 + panX + x1 * scale,
    y: h / 2 + panY - y2 * scale,
    depth: z2 + 28
  };
}

function val(id, def, minV) {
  var v = parseFloat(document.getElementById(id).value);
  if (isNaN(v)) return def;
  return (minV !== undefined && v < minV) ? minV : v;
}

function addBox(list, cx, cy, cz, sx, sy, sz, cTop, cFront, cBack, cRight, cLeft, stroke, rotY, rotX) {
  var hx = sx / 2, hy = sy / 2, hz = sz / 2;
  var cxR = Math.cos(rotX), sxR = Math.sin(rotX);
  var cyR = Math.cos(rotY), syR = Math.sin(rotY);

  function tr(lx, ly, lz) {
    var y1 = ly * cxR - lz * sxR;
    var z1 = ly * sxR + lz * cxR;
    var x2 = lx * cyR - z1 * syR;
    var z2 = lx * syR + z1 * cyR;
    return project(cx + x2, cy + y1, cz + z2);
  }

  var p0 = tr(-hx, -hy, -hz);
  var p1 = tr( hx, -hy, -hz);
  var p2 = tr( hx,  hy, -hz);
  var p3 = tr(-hx,  hy, -hz);
  var p4 = tr(-hx, -hy,  hz);
  var p5 = tr( hx, -hy,  hz);
  var p6 = tr( hx,  hy,  hz);
  var p7 = tr(-hx,  hy,  hz);

  function pushFace(a, b, c, d, col) {
    list.push({
      a: a, b: b, c: c, d: d,
      depth: (a.depth + b.depth + c.depth + d.depth) / 4,
      color: col,
      stroke: stroke
    });
  }

  pushFace(p3, p2, p6, p7, cTop);
  pushFace(p4, p5, p6, p7, cFront);
  pushFace(p0, p1, p2, p3, cBack);
  pushFace(p1, p5, p6, p2, cRight);
  pushFace(p0, p4, p7, p3, cLeft);
}

function render() {
  var out = '';
  for (var i = -24; i <= 24; i += 2) {
    var g1 = project(i, 0, -24), g2 = project(i, 0, 24);
    out += '<line x1="' + g1.x.toFixed(1) + '" y1="' + g1.y.toFixed(1) + '" x2="' + g2.x.toFixed(1) + '" y2="' + g2.y.toFixed(1) + '" stroke="#1e293b" stroke-width="1"/>';
    var g3 = project(-24, 0, i), g4 = project(24, 0, i);
    out += '<line x1="' + g3.x.toFixed(1) + '" y1="' + g3.y.toFixed(1) + '" x2="' + g4.x.toFixed(1) + '" y2="' + g4.y.toFixed(1) + '" stroke="#1e293b" stroke-width="1"/>';
  }

  var panelL = val('panelL', 2.27, 0.2);
  var panelW = val('panelW', 1.13, 0.2);
  var panelT = val('panelT', 3.5, 0.5) / 100;

  var tiltRad = val('tilt', 15, 0) * Math.PI / 180;
  var mountH = val('mountH', 0.35, 0.02);
  var spacing = val('spacing', 3, 0) / 100;
  var azimuthRad = val('azimuth', 0) * Math.PI / 180;

  var totalSpanX = 0;
  for (var m = 0; m < roofs.length; m++) {
    var rm = roofs.at(m);
    var rw = Math.max(0.5, rm.w);
    var rg = m === 0 ? 0 : Math.max(0, rm.gap);
    totalSpanX += rw + rg;
  }

  var cursorX = -totalSpanX / 2;
  var polys = new Array();
  var labelPoints = new Array();

  var placedPanels = 0;
  var outBounds = 0;

  var cosA = Math.cos(azimuthRad);
  var sinA = Math.sin(azimuthRad);

  for (var r = 0; r < roofs.length; r++) {
    var rr = roofs.at(r);
    var rw = Math.max(0.5, rr.w);
    var rl = Math.max(0.5, rr.l);
    var rh = Math.max(0.2, rr.h);
    var rg = r === 0 ? 0 : Math.max(0, rr.gap);
    var countOnRoof = Math.max(0, Math.floor(rr.panels));

    var cx = cursorX + rg + rw / 2;
    cursorX += rg + rw;

    addBox(polys, cx, rh / 2, 0, rw, rh, rl, '#94a3b8', '#64748b', '#475569', '#52637a', '#78889c', '#334155', 0, 0);

    var lblPos = project(cx, 0.15, rl / 2 + 0.6);
    labelPoints.push({ x: lblPos.x, y: lblPos.y, text: 'Khối #' + (r + 1) + ' (' + countOnRoof + ' tấm)' });

    if (countOnRoof <= 0) continue;

    var cols = Math.max(1, Math.floor((rw - 0.2) / (panelW + spacing)));
    var rows = Math.ceil(countOnRoof / cols);
    var stepX = panelW + spacing;
    var stepZ = panelL * Math.cos(tiltRad) + spacing;

    for (var idx = 0; idx < countOnRoof; idx++) {
      var c = idx % cols;
      var row = Math.floor(idx / cols);
      var colsRow = (row === rows - 1 && countOnRoof % cols !== 0) ? (countOnRoof % cols) : cols;

      var lx = (c - (colsRow - 1) / 2) * stepX;
      var lz = (row - (rows - 1) / 2) * stepZ;

      var rx = lx * cosA - lz * sinA;
      var rz = lx * sinA + lz * cosA;

      var px = cx + rx;
      var pz = rz;

      addBox(polys, px, rh + mountH / 2, pz, 0.08, mountH, 0.08, '#d97706', '#b45309', '#92400e', '#b45309', '#d97706', '#78350f', azimuthRad, 0);
      addBox(polys, px, rh + mountH, pz, panelW, Math.max(panelT, 0.04), panelL, '#1d4ed8', '#cbd5e1', '#94a3b8', '#cbd5e1', '#cbd5e1', '#60a5fa', azimuthRad, -tiltRad);

      placedPanels++;
      if (Math.abs(lx) + panelW / 2 > rw / 2 || Math.abs(lz) + (panelL * Math.cos(tiltRad)) / 2 > rl / 2) {
        outBounds++;
      }
    }
  }

  polys.sort(function (a, b) { return b.depth - a.depth; });

  for (var k = 0; k < polys.length; k++) {
    var p = polys.at(k);
    var pts = p.a.x.toFixed(1) + ',' + p.a.y.toFixed(1) + ' ' +
              p.b.x.toFixed(1) + ',' + p.b.y.toFixed(1) + ' ' +
              p.c.x.toFixed(1) + ',' + p.c.y.toFixed(1) + ' ' +
              p.d.x.toFixed(1) + ',' + p.d.y.toFixed(1);
    out += '<polygon points="' + pts + '" fill="' + p.color + '" stroke="' + p.stroke + '" stroke-width="0.8"/>';
  }

  for (var t = 0; t < labelPoints.length; t++) {
    var lp = labelPoints.at(t);
    out += '<text x="' + lp.x.toFixed(1) + '" y="' + lp.y.toFixed(1) + '" fill="#7dd3fc" font-size="11" font-weight="bold" text-anchor="middle">' + lp.text + '</text>';
  }

  svg.innerHTML = out;

  var area1 = panelW * panelL;
  var areaTotal = area1 * placedPanels;
  var warnMsg = outBounds > 0
    ? '<div style="color:#fca5a5;margin-top:4px;">⚠ Có ' + outBounds + ' tấm vượt ra ngoài mép mái.</div>'
    : '<div style="color:#6ee7b7;margin-top:4px;">✓ Toàn bộ tấm pin nằm gọn trong từng khối mái.</div>';

  document.getElementById('statsBox').innerHTML =
    '<div><strong>Tổng số khối mái:</strong> ' + roofs.length + ' khối</div>' +
    '<div><strong>Tổng số tấm pin:</strong> ' + placedPanels + ' tấm</div>' +
    '<div><strong>Tổng diện tích pin:</strong> ' + areaTotal.toFixed(2) + ' m²</div>' +
    '<div><strong>Công suất ước tính:</strong> ~' + (areaTotal * 0.21).toFixed(2) + ' kWp</div>' + warnMsg;
}

var drag = false, lx = 0, ly = 0;
svg.onmousedown = function (e) { drag = true; lx = e.clientX; ly = e.clientY; };
window.onmouseup = function () { drag = false; };
window.onmousemove = function (e) {
  if (!drag) return;
  var dx = e.clientX - lx, dy = e.clientY - ly;
  lx = e.clientX; ly = e.clientY;
  if (e.shiftKey || e.buttons === 2) { panX += dx; panY += dy; }

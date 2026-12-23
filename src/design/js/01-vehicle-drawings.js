/* ======================================================================
   PLATES AND CONDITION WORDS
   The vehicles themselves are 3D models and stills taken from them (07-vehicle-3d.js).
   ====================================================================== */
function plate(a) {
  if (a.reg) return '<span class="reg" title="Sample registration">' + esc(a.reg) + '</span>';
  return '<span class="reg id" title="' + (a.type === 'trailer' ? 'Trailer ID' : 'Fleet number') + '">' + esc(a.ident) + '</span>';
}
var SPILL = { green: 'Compliant', amber: 'Advisory', red: 'Critical' };
function sPill(level, text) { return '<span class="spill ' + level + '">' + esc(text || SPILL[level]) + '</span>'; }
function statusWord(level, text) { return '<span class="status ' + level + '">' + esc(text) + '</span>'; }


importScripts('engine.js');
onmessage = e => { const d = e.data; postMessage({ id: d.id, mv: think(d.s, d.l, d.ms) }); };

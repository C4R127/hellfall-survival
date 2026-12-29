'use strict';
/*
 * Salas en línea para hasta MAX jugadores. Un servidor compatible con PeerJS pone en contacto a los jugadores a partir
 * del código de sala; después cada invitado se conecta directamente con el anfitrión (WebRTC), que es quien reparte
 * los mensajes. Al empezar la partida la sala se cierra y el servidor deja de intervenir.
 *
 *   HF.Net.create()      abre una sala y devuelve su código
 *   HF.Net.join(código)  entra en la sala de otro
 *   HF.Net.lock()        no admite a nadie más        HF.Net.unlock()   vuelve a abrir la misma sala
 *   HF.Net.send(texto, asiento)   canal fiable y ordenado
 *   HF.Net.fast(dato, asiento)    canal rápido, puede perder mensajes
 *   HF.Net.drop(asiento) cuelga a un jugador          HF.Net.close()    cuelga a todos
 * Asientos: 0 es el anfitrión; los invitados, del 1 a MAX - 1. Un invitado solo tiene conexión con el 0.
 * Avisos: onReady(), onOpen(asiento), onClose(asiento), onError(texto), onText(texto, asiento), onFast(texto | ArrayBuffer, asiento)
 *
 * Para usar un servidor propio (npm i peer) basta con cambiar HF.Net.config.
 */
(function (HF) {
  const MAX = 5;
  const PREFIX = 'hellfall-coop-';
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin letras ni números que se confundan
  const LEN = 5;

  const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36)).join('');
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(LEN)), (b) => ABC[b % ABC.length]).join('');

  const Net = {
    MAX,
    config: {
      server: 'wss://0.peerjs.com/peerjs',
      key: 'peerjs',
      // los mismos valores públicos que trae PeerJS; el segundo hace de puente si la conexión directa falla
      ice: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
      ],
      timeout: 20000,
    },
    code: null,
    hosting: false,
    ready: false,      // el servidor de salas ha aceptado el código: ya se puede entrar
    locked: false,     // partida en marcha: no entra nadie
    peers: new Map(),  // asiento → conexión
    onReady() {}, onOpen() {}, onClose() {}, onError() {}, onText() {}, onFast() {},

    get supported() { return typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function'; },
    /** ¿Hay alguien conectado? */
    get open() { for (const P of this.peers.values()) if (P.open) return true; return false; },
    /** «k7-4qx» → «K74QX»; null si no puede ser un código. */
    clean(text) {
      const c = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return c.length === LEN && [...c].every((x) => ABC.includes(x)) ? c : null;
    },
    pretty(code) { return code ? code.slice(0, 2) + '-' + code.slice(2) : ''; },

    create() {
      this.close();
      this.hosting = true;
      this.code = newCode();
      this.host();
      return this.code;
    },
    host() { this.dial(PREFIX + this.code, () => { this.ready = true; this.onReady(); }); },
    join(code) {
      this.close();
      this.hosting = false;
      this.code = code;
      this.dial('hellfall-' + token(), () => this.call(PREFIX + code));
      this.waitT = setTimeout(() => { if (!this.open) this.fail('No se ha podido conectar. Comprobad el código y vuestra conexión.'); }, this.config.timeout);
    },
    lock() {
      if (!this.hosting) return;
      this.locked = true;
      this.hangServer();
      for (const P of [...this.peers.values()]) if (!P.open) this.dropPeer(P); // quien estaba a medio entrar se queda fuera
    },
    unlock() {
      if (!this.hosting || !this.locked) return;
      this.locked = false;
      this.host();
    },

    /* ---------------- servidor de salas ---------------- */
    dial(id, ready) {
      const C = this.config;
      let ws;
      try { ws = new WebSocket(`${C.server}?key=${C.key}&id=${encodeURIComponent(id)}&token=${token()}&version=1.5.5`); } catch (e) { this.fail('No se ha podido contactar con el servidor de salas.'); return; }
      this.ws = ws;
      let greeted = false;
      ws.onmessage = (e) => {
        if (ws !== this.ws) return;
        let m;
        try { m = JSON.parse(e.data); } catch (err) { return; }
        if (!m) return;
        if (m.type === 'OPEN') {
          greeted = true;
          this.beat = setInterval(() => this.tell({ type: 'HEARTBEAT' }), 5000);
          ready();
        } else if (m.type === 'ID-TAKEN') { // código repetido: otro. Con gente dentro es el nuestro, que aún no ha caducado
          if (this.hosting) { if (this.open) this.redial(); else this.create(); }
        } else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') this.lostServer('El servidor de salas ha rechazado la conexión.');
        else if (m.type === 'EXPIRE') { if (!this.hosting && !this.open) this.fail('Esa sala no existe, ya se ha cerrado o su partida ha empezado.'); }
        else this.signal(m).catch(() => { if (!this.hosting) this.fail('No se ha podido establecer la conexión.'); });
      };
      ws.onclose = ws.onerror = () => {
        if (ws !== this.ws || (this.open && !this.hosting)) return;
        this.lostServer(greeted ? 'Se ha perdido el contacto con el servidor de salas.' : 'No se ha podido contactar con el servidor de salas.');
      };
    },
    /** Sin servidor no entra nadie más, pero los que ya están siguen dentro. */
    lostServer(text) { if (this.hosting && this.open) this.redial(); else this.fail(text); },
    redial() {
      this.hangServer();
      this.onReady();
      this.redialT = setTimeout(() => { if (this.hosting && !this.locked && !this.ws) this.host(); }, 5000);
    },
    tell(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); },
    hangServer() {
      clearInterval(this.beat);
      clearTimeout(this.redialT);
      const ws = this.ws;
      this.ws = null;
      this.ready = false;
      if (ws) try { ws.close(); } catch (e) { /* ya estaba cerrado */ }
    },

    /* ---------------- conexiones directas ---------------- */
    peer(seat, to, cid) {
      const pc = new RTCPeerConnection({ iceServers: this.config.ice });
      const P = { seat, to, cid, pc, r: null, f: null, early: [], open: false };
      this.peers.set(seat, P);
      pc.onicecandidate = (e) => { if (e.candidate) this.tell({ type: 'CANDIDATE', dst: to, payload: { type: 'data', connectionId: cid, candidate: e.candidate } }); };
      pc.onconnectionstatechange = () => {
        if (this.peers.get(seat) !== P) return;
        clearTimeout(P.lostT);
        if (pc.connectionState === 'failed') this.lost(P);
        else if (pc.connectionState === 'disconnected') P.lostT = setTimeout(() => this.lost(P), 8000);
      };
      return P;
    },
    async call(to) {
      const P = this.peer(0, to, 'dc_' + token()), pc = P.pc;
      this.wire(P, pc.createDataChannel('r'), pc.createDataChannel('f', { ordered: false, maxRetransmits: 0 }));
      await pc.setLocalDescription(await pc.createOffer());
      this.tell({ type: 'OFFER', dst: to, payload: { type: 'data', connectionId: P.cid, label: P.cid, reliable: true, serialization: 'raw', sdp: { type: 'offer', sdp: pc.localDescription.sdp } } });
    },
    freeSeat() { for (let i = 1; i < MAX; i++) if (!this.peers.has(i)) return i; return 0; },
    from(src) { for (const P of this.peers.values()) if (P.to === src) return P; return null; },
    async signal(m) {
      const D = m.payload || {};
      if (m.type === 'OFFER' && this.hosting) {
        if (this.from(m.src)) return;
        const seat = this.locked ? 0 : this.freeSeat();
        if (!seat) { this.tell({ type: 'ANSWER', dst: m.src, payload: { type: 'data', connectionId: D.connectionId, full: true } }); return; }
        const P = this.peer(seat, m.src, D.connectionId), pc = P.pc, ch = {};
        pc.ondatachannel = (e) => { ch[e.channel.label] = e.channel; if (ch.r && ch.f) this.wire(P, ch.r, ch.f); };
        P.waitT = setTimeout(() => { if (!P.open) this.dropPeer(P); }, this.config.timeout); // si no llega a abrirse, el sitio queda libre
        try {
          await pc.setRemoteDescription(D.sdp);
          await pc.setLocalDescription(await pc.createAnswer());
        } catch (e) { this.dropPeer(P); return; } // un invitado que falla no afecta a los demás
        this.tell({ type: 'ANSWER', dst: m.src, payload: { type: 'data', connectionId: P.cid, sdp: { type: 'answer', sdp: pc.localDescription.sdp } } });
        await this.flushEarly(P);
        return;
      }
      const P = this.from(m.src);
      if (!P) return;
      if (m.type === 'ANSWER' && !this.hosting) {
        if (D.full) { this.fail('Esa sala ya está completa.'); return; }
        await P.pc.setRemoteDescription(D.sdp);
        await this.flushEarly(P);
      } else if (m.type === 'CANDIDATE') {
        if (P.pc.remoteDescription) await P.pc.addIceCandidate(D.candidate).catch(() => {}); else P.early.push(D.candidate);
      }
    },
    async flushEarly(P) { for (const c of P.early.splice(0)) await P.pc.addIceCandidate(c).catch(() => {}); },
    wire(P, r, f) {
      P.r = r; P.f = f;
      f.binaryType = 'arraybuffer';
      const mine = () => this.peers.get(P.seat) === P, held = [];
      const up = () => {
        if (P.open || !mine() || r.readyState !== 'open' || f.readyState !== 'open') return;
        P.open = true;
        clearTimeout(P.waitT);
        if (!this.hosting) { clearTimeout(this.waitT); this.hangServer(); } // al invitado ya no le hace falta
        this.onOpen(P.seat);
        for (const t of held.splice(0)) this.onText(t, P.seat);
      };
      r.onopen = f.onopen = up;
      // un canal puede abrirse antes que el otro: lo que llegue entretanto se guarda, porque aún no se podría contestar
      r.onmessage = (e) => { if (!mine()) return; if (P.open) this.onText(e.data, P.seat); else held.push(e.data); };
      f.onmessage = (e) => { if (mine()) this.onFast(e.data, P.seat); };
      r.onclose = () => { if (mine()) this.lost(P); };
      up();
    },

    send(text, seat) { const P = this.peers.get(seat); if (P && P.open && P.r.readyState === 'open') P.r.send(text); },
    fast(data, seat) { const P = this.peers.get(seat); if (P && P.open && P.f.readyState === 'open' && P.f.bufferedAmount < 65536) P.f.send(data); },

    dropPeer(P) {
      clearTimeout(P.lostT); clearTimeout(P.waitT);
      if (this.peers.get(P.seat) === P) this.peers.delete(P.seat);
      P.open = false;
      try { P.pc.close(); } catch (e) { /* ya estaba cerrado */ }
    },
    /** Cuelga a un jugador cuando le haya llegado lo último que se le envió. */
    drop(seat) { const P = this.peers.get(seat); if (P) setTimeout(() => { if (this.peers.get(seat) === P) this.lost(P); }, 300); },
    lost(P) {
      const was = P.open;
      if (this.peers.get(P.seat) !== P) return;
      this.dropPeer(P);
      if (was) this.onClose(P.seat); else if (!this.hosting) this.fail('No se ha podido establecer la conexión.');
    },
    fail(text) { this.close(); this.onError(text); },
    close() {
      clearTimeout(this.waitT);
      for (const P of [...this.peers.values()]) this.dropPeer(P);
      this.hangServer();
      this.hosting = this.locked = false;
      this.code = null;
    },
  };

  HF.Net = Net;
})(window.HF);

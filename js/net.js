'use strict';
/*
 * Salas en línea para dos. Un servidor compatible con PeerJS pone en contacto a los jugadores a partir del
 * código de sala; después los dos navegadores se conectan directamente (WebRTC) y el servidor deja de intervenir.
 *
 *   HF.Net.create()      abre una sala y devuelve su código
 *   HF.Net.join(código)  entra en la sala de otro
 *   HF.Net.send(texto)   canal fiable y ordenado          HF.Net.fast(dato)   canal rápido, puede perder mensajes
 *   HF.Net.close()       cuelga
 * Avisos: onOpen(), onClose(motivo), onError(texto), onText(texto), onFast(texto | ArrayBuffer)
 *
 * Para usar un servidor propio (npm i peer) basta con cambiar HF.Net.config.
 */
(function (HF) {
  const PREFIX = 'hellfall-coop-';
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin letras ni números que se confundan
  const LEN = 5;

  const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36)).join('');
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(LEN)), (b) => ABC[b % ABC.length]).join('');

  const Net = {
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
    open: false,
    hosting: false,
    onOpen() {}, onClose() {}, onError() {}, onText() {}, onFast() {},

    get supported() { return typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function'; },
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
      this.dial(PREFIX + this.code, () => this.onReady && this.onReady(this.code));
      return this.code;
    },
    join(code) {
      this.close();
      this.hosting = false;
      this.code = code;
      this.dial('hellfall-' + token(), () => this.call(PREFIX + code));
      this.waitT = setTimeout(() => { if (!this.open) this.fail('No se ha podido conectar. Comprobad el código y vuestra conexión.'); }, this.config.timeout);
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
        if (m.type === 'OPEN') {
          greeted = true;
          this.beat = setInterval(() => this.tell({ type: 'HEARTBEAT' }), 5000);
          ready();
        } else if (m.type === 'ID-TAKEN') { if (this.hosting) this.create(); } // código repetido: otro
        else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') this.fail('El servidor de salas ha rechazado la conexión.');
        else if (m.type === 'EXPIRE') { if (!this.hosting && !this.open) this.fail('Esa sala no existe o ya se ha cerrado.'); }
        else this.signal(m).catch(() => this.fail('No se ha podido establecer la conexión.'));
      };
      ws.onclose = ws.onerror = () => {
        if (ws !== this.ws || this.open) return;
        this.fail(greeted ? 'Se ha perdido el contacto con el servidor de salas.' : 'No se ha podido contactar con el servidor de salas.');
      };
    },
    tell(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); },
    hangServer() {
      clearInterval(this.beat);
      const ws = this.ws;
      this.ws = null;
      if (ws) try { ws.close(); } catch (e) { /* ya estaba cerrado */ }
    },

    /* ---------------- conexión directa ---------------- */
    peer(to) {
      const pc = this.pc = new RTCPeerConnection({ iceServers: this.config.ice });
      this.to = to;
      this.early = [];
      pc.onicecandidate = (e) => { if (e.candidate) this.tell({ type: 'CANDIDATE', dst: to, payload: { type: 'data', connectionId: this.cid, candidate: e.candidate } }); };
      pc.onconnectionstatechange = () => {
        if (pc !== this.pc) return;
        clearTimeout(this.lostT);
        if (pc.connectionState === 'failed') this.lost();
        else if (pc.connectionState === 'disconnected') this.lostT = setTimeout(() => { if (pc === this.pc) this.lost(); }, 8000);
      };
      return pc;
    },
    async call(to) {
      this.cid = 'dc_' + token();
      const pc = this.peer(to);
      this.wire(pc.createDataChannel('r'), pc.createDataChannel('f', { ordered: false, maxRetransmits: 0 }));
      await pc.setLocalDescription(await pc.createOffer());
      this.tell({ type: 'OFFER', dst: to, payload: { type: 'data', connectionId: this.cid, label: this.cid, reliable: true, serialization: 'raw', sdp: { type: 'offer', sdp: pc.localDescription.sdp } } });
    },
    async signal(m) {
      const P = m.payload || {};
      if (m.type === 'OFFER' && this.hosting) {
        if (this.pc) { this.tell({ type: 'ANSWER', dst: m.src, payload: { type: 'data', connectionId: P.connectionId, full: true } }); return; }
        this.cid = P.connectionId;
        const pc = this.peer(m.src), ch = {};
        pc.ondatachannel = (e) => { ch[e.channel.label] = e.channel; if (ch.r && ch.f) this.wire(ch.r, ch.f); };
        // si no llega a abrirse, la sala vuelve a quedar libre
        this.waitT = setTimeout(() => { if (!this.open && pc === this.pc) { this.dropPeer(); } }, this.config.timeout);
        await pc.setRemoteDescription(P.sdp);
        await pc.setLocalDescription(await pc.createAnswer());
        this.tell({ type: 'ANSWER', dst: m.src, payload: { type: 'data', connectionId: this.cid, sdp: { type: 'answer', sdp: pc.localDescription.sdp } } });
        await this.flushEarly();
      } else if (m.type === 'ANSWER' && this.pc && m.src === this.to) {
        if (P.full) { this.fail('Esa sala ya está completa.'); return; }
        await this.pc.setRemoteDescription(P.sdp);
        await this.flushEarly();
      } else if (m.type === 'CANDIDATE' && this.pc && m.src === this.to) {
        if (this.pc.remoteDescription) await this.pc.addIceCandidate(P.candidate); else this.early.push(P.candidate);
      }
    },
    async flushEarly() { for (const c of this.early.splice(0)) await this.pc.addIceCandidate(c); },
    wire(r, f) {
      this.r = r; this.f = f;
      f.binaryType = 'arraybuffer';
      const up = () => {
        if (this.open || r !== this.r || r.readyState !== 'open' || f.readyState !== 'open') return;
        this.open = true;
        clearTimeout(this.waitT);
        this.hangServer(); // ya no hace falta
        this.onOpen();
      };
      r.onopen = f.onopen = up;
      r.onmessage = (e) => { if (r === this.r) this.onText(e.data); };
      f.onmessage = (e) => { if (f === this.f) this.onFast(e.data); };
      r.onclose = () => { if (r === this.r) this.lost(); };
      up();
    },

    send(text) { if (this.open && this.r.readyState === 'open') this.r.send(text); },
    fast(data) { if (this.open && this.f.readyState === 'open' && this.f.bufferedAmount < 65536) this.f.send(data); },

    dropPeer() {
      clearTimeout(this.lostT); clearTimeout(this.waitT);
      const pc = this.pc;
      this.pc = this.r = this.f = null;
      this.open = false;
      if (pc) try { pc.close(); } catch (e) { /* ya estaba cerrado */ }
    },
    lost() { if (!this.open) return; this.close(); this.onClose(); },
    fail(text) { this.close(); this.onError(text); },
    close() {
      this.dropPeer();
      this.hangServer();
      this.code = null;
    },
  };

  HF.Net = Net;
})(window.HF);

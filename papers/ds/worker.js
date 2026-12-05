/* DS-LOR simulation job runner. Inside a Web Worker it talks via postMessage; when Workers are
   unavailable (e.g. opened from file://) page.js loads this file with a <script> tag and sets
   self.__dsPost to receive the messages on the main thread. */
if (typeof importScripts === 'function' && typeof DS === 'undefined') importScripts('physics.js');
(function (scope) {
  const post = (m, t) => (scope.__dsPost ? scope.__dsPost(m) : scope.postMessage(m, t));
  const eng = new scope.DS.Engine();
  let job = 0, active = false, opts = { sigma: 1, ref: 'flat' };
  function snapshot(withRecon) {
    const msg = { type: 'progress', state: eng.state(), sino: Float32Array.from(eng.sino) };
    const tr = [msg.sino.buffer];
    if (withRecon && eng.acc > 50) {
      const r = eng.recon(opts);
      msg.img = Float32Array.from(r.img); msg.metrics = r.metrics; tr.push(msg.img.buffer);
    }
    return [msg, tr];
  }
  scope.__dsHandle = m => {
    if (m.cmd === 'run') {
      const id = ++job; opts = m.opts; eng.reset(m.params); active = true;
      const N = m.params.N, CH = 100000; let lastRecon = 0;
      const tick = () => {
        if (id !== job) return;
        const t0 = Date.now();
        do { eng.run(Math.min(CH, N - eng.done)); } while (eng.done < N && Date.now() - t0 < 120);
        const fin = eng.done >= N, now = Date.now(), doRecon = fin || now - lastRecon > 700;
        if (doRecon) lastRecon = now;
        if (fin) active = false;
        const [msg, tr] = snapshot(doRecon); msg.final = fin; msg.N = N; msg.params = m.params;
        post(msg, tr);
        if (!fin) setTimeout(tick, 0);
      };
      setTimeout(tick, 0);
    } else if (m.cmd === 'stop') {
      job++; active = false;
      const [msg, tr] = snapshot(true); msg.final = true; msg.stopped = true; msg.N = eng.done; post(msg, tr);
    } else if (m.cmd === 'recon') {
      opts = m.opts;
      if (!active && eng.acc > 50) { const [msg, tr] = snapshot(true); msg.final = true; msg.reconOnly = true; msg.N = eng.done; post(msg, tr); }
    }
  };
  if (!scope.__dsPost) scope.onmessage = e => scope.__dsHandle(e.data);
})(self);

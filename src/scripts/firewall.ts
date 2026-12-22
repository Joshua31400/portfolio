// Moteur de règles : reprend la matrice iptables documentée dans zone-z-firewall.md.
// Comme iptables, la première règle qui correspond l'emporte.
type Rule = { n: number; src: string; dst: string; ports: number[]; log: string };

const RULES: Rule[] = [
  { n: 2, src: '192.168.20.', dst: '10.0.0.', ports: [22, 443, 3000, 8086, 8883], log: 'FW-VPN-DMZ' },
  { n: 3, src: '192.168.10.', dst: '10.0.0.', ports: [8883], log: 'FW-IOT-MQTT' },
  { n: 4, src: '192.168.20.', dst: '10.0.0.', ports: [22, 443, 3000, 8086], log: 'FW-ADMIN-DMZ' },
  { n: 5, src: '192.168.30.', dst: '10.0.0.', ports: [443], log: 'FW-BUREAU-DMZ' },
  { n: 6, src: '192.168.30.', dst: '10.0.0.30', ports: [3000], log: 'FW-BUREAU-GRAFANA' },
];

export function evaluate(src: string, dst: string, port: number) {
  const rule = RULES.find((r) => src.startsWith(r.src) && dst.startsWith(r.dst) && r.ports.includes(port));
  return rule ? { pass: true, n: rule.n, log: rule.log } : { pass: false, n: 9, log: 'FW-BLOCKED' };
}

const root = document.querySelector<HTMLElement>('[data-firewall]');
if (root) {
  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const text = JSON.parse(root.dataset.text!);
  const packet = $<HTMLElement>('[data-packet]');
  const wall = $<HTMLElement>('[data-wall]');
  const board = $<HTMLElement>('[data-board]');
  const verdict = $<HTMLElement>('[data-verdict]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let run = 0;

  const chosen = (name: string) => $<HTMLInputElement>(`input[name="${name}"]:checked`);
  const edge = (el: Element, side: 'left' | 'right') => {
    const b = board.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r[side] - b.left, y: r.top + r.height / 2 - b.top };
  };

  async function send(animate: boolean) {
    const id = ++run;
    const s = chosen('src');
    const d = chosen('dst');
    const res = evaluate(s.dataset.ip!, d.dataset.ip!, Number(d.dataset.port));

    const show = () => {
      root!.dataset.result = res.pass ? 'pass' : 'block';
      $('[data-title]').textContent = res.pass ? text.pass : text.block;
      $('[data-why]').textContent = text.why[res.pass ? s.value : `${s.value}Block`];
      $('[data-log]').textContent = `[${res.log}] ${s.dataset.ip} → ${d.dataset.ip}:${d.dataset.port}`;
      $('[data-rule]').textContent = `${text.rule} ${res.n}`;
      verdict.classList.add('ready');
    };

    if (!animate || reduced.matches) return show();

    root!.dataset.result = 'flying';
    const a = edge(s.closest('label')!, 'right');
    const w = edge(wall, 'left');
    const b = edge(d.closest('label')!, 'left');
    const at = (x: number, y: number, extra = '') => ({ transform: `translate(${x}px, ${y}px) ${extra}`, opacity: 1 });
    packet.getAnimations().forEach((x) => x.cancel());

    const wy = (a.y + b.y) / 2;
    await packet.animate([at(a.x, a.y), at(w.x, wy)], { duration: 480, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }).finished.catch(() => {});
    if (id !== run) return;
    if (res.pass) {
      await packet.animate([at(w.x, wy), at(b.x, b.y)], { duration: 480, easing: 'cubic-bezier(.2,.5,.3,1)', fill: 'forwards' }).finished.catch(() => {});
    } else {
      packet.animate([at(w.x, wy), { transform: `translate(${w.x - 26}px, ${wy + 34}px) scale(.3)`, opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
    }
    if (id === run) show();
  }

  root.addEventListener('change', () => send(true));
  send(false);
}

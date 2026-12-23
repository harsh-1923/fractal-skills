// One cylinder, one cycle: 720° of crank. Heat released on a Wiebe curve into a
// single zone of ideal gas. 0° is the top of the intake stroke, so firing is at 360°.
const rad = Math.PI / 180;
export const BORE = 0.086, STROKE = 0.086, ROD = 0.143;
const AREA = (Math.PI * BORE ** 2) / 4, SWEPT = AREA * STROKE;
const GAMMA = 1.32, ATM = 101325, BURN = 50, EVO = 500, R = 287, T_IN = 320;
const HEAT = 44e6 / 15.7; // J per kg of mixture at the chemically right mix
const BURNED = 0.85; // the rest goes to the walls or never burns

/** Piston distance below top dead centre, in metres. */
export const drop = (a) => {
  const r = STROKE / 2, s = r * Math.sin(a * rad);
  return r + ROD - (r * Math.cos(a * rad) + Math.sqrt(ROD ** 2 - s ** 2));
};
export const volume = (a, ratio) => SWEPT / (ratio - 1) + AREA * drop(a);
export const burnt = (a, spark) => (a < spark ? 0 : 1 - Math.exp(-5 * ((a - spark) / BURN) ** 3));

export function cycle({ ratio, advance, throttle }) {
  const spark = 360 - advance, pin = ATM * throttle;
  const mass = (pin * volume(180, ratio)) / (R * T_IN);
  const heat = mass * HEAT * BURNED;
  const p = new Float64Array(721);
  for (let a = 0; a <= 180; a++) p[a] = pin;
  let P = pin;
  const n = 10;
  for (let a = 180; a < EVO; a++) {
    for (let i = 0; i < n; i++) {
      const x = a + i / n, y = x + 1 / n;
      const v = volume(x, ratio), dv = volume(y, ratio) - v;
      const dq = heat * (burnt(y, spark) - burnt(x, spark));
      P += (-GAMMA * P * dv + (GAMMA - 1) * dq) / (v + dv / 2);
    }
    p[a + 1] = P;
  }
  // The exhaust valve opens and the pressure drains to the outside.
  for (let a = EVO; a < 720; a++) p[a + 1] = ATM * 1.05 + (p[EVO] - ATM * 1.05) * Math.exp(-(a + 1 - EVO) / 18);
  let work = 0;
  for (let a = 0; a < 720; a++) work += ((p[a] + p[a + 1]) / 2) * (volume(a + 1, ratio) - volume(a, ratio));
  const peak = p.indexOf(Math.max(...p));
  return { p, spark, work, torque: work / (4 * Math.PI), efficiency: work / (mass * HEAT), peakAt: peak, peak: p[peak] };
}

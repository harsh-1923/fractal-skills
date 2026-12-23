// Circular orbit, year of 365 days counted from the March equinox.
const rad = Math.PI / 180;
export const YEAR = 365;
const S0 = 1361; // sunlight above the atmosphere, W/m²

/** The latitude the Sun is overhead at, in degrees. */
export const overhead = (day, tilt) => Math.asin(Math.sin(tilt * rad) * Math.sin((2 * Math.PI * day) / YEAR)) / rad;

/** Half the daylight, as an angle of the Earth's spin: 0 is no day, π is no night. */
const halfDay = (lat, dec) => {
  const x = -Math.tan(lat * rad) * Math.tan(dec * rad);
  return x >= 1 ? 0 : x <= -1 ? Math.PI : Math.acos(x);
};
export const daylight = (day, lat, tilt) => (24 / Math.PI) * halfDay(lat, overhead(day, tilt));
export const noonHeight = (day, lat, tilt) => Math.max(0, 90 - Math.abs(lat - overhead(day, tilt)));
export const sunlight = (day, lat, tilt) => {
  const d = overhead(day, tilt), h = halfDay(lat, d);
  const [p, q] = [lat * rad, d * rad];
  return Math.max(0, (S0 / Math.PI) * (h * Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.sin(h)));
};
export const model = ({ day, lat, tilt }) => ({
  overhead: overhead(day, tilt),
  daylight: daylight(day, lat, tilt),
  noon: noonHeight(day, lat, tilt),
  sunlight: sunlight(day, lat, tilt),
});

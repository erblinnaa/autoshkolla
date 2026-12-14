// @ts-check
// Inicialet e emrit (p.sh. "Blerta Hoxha" → "BH"), të njëjta kudo në aplikacion
export function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

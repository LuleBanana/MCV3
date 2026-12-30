// Provera naziva voice kanala. Vraća poruku o grešci ili null ako je naziv u redu.
const { badWords } = require('../config');

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
const normalize = (text) => text.toLowerCase().replace(/đ/g, 'dj')
  .normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[013457@$!]/g, (c) => LEET[c]);

// "k u r a c" i "k.u.r.a.c" se spajaju u jednu reč
const words = (text) => normalize(text)
  .replace(/(?<![a-z])([a-z])[^a-z]+(?=[a-z](?![a-z]))/g, '$1')
  .split(/[^a-z]+/);
// svako slovo može da se ponovi: "kuuurac"
const patterns = badWords.map((w) => {
  const whole = w.endsWith('$');
  const letters = [...normalize(whole ? w.slice(0, -1) : w)];
  return new RegExp(`^${letters.join('+')}+${whole ? '$' : ''}`);
});

function checkName(name) {
  const letters = name.match(/\p{L}/gu) ?? [];
  const upper = letters.filter((c) => c !== c.toLowerCase()).length;
  if (name.length < 2) return 'Naziv je prekratak.';
  if (letters.length >= 5 && upper / letters.length > 0.7) return 'Naziv ne sme biti napisan velikim slovima.';
  if ((name.match(/[!?]/g) ?? []).length > 1 || /([^\p{L}\p{N}\s])\1/u.test(name) || /(.)\1{3,}/u.test(name)) {
    return 'Nemoj ponavljati znakove (npr. "!!!" ili "aaaa").';
  }
  if (/https?:|discord\.gg|www\./i.test(name)) return 'Linkovi nisu dozvoljeni u nazivu.';
  if (words(name).some((w) => patterns.some((p) => p.test(w)))) return 'Naziv sadrži neprimerene reči.';
  return null;
}

module.exports = { checkName };

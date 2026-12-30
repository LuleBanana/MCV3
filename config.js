// Ovde menja imena i boje. Token ide u .env, ne ovde!
module.exports = {
  modRoles: ['moderator', 'admin', 'owner'],
  checkMinutes: 3,
  roles: { filmmaker: 'FilmMaker', film: 'film' },
  channels: { welcome: 'dobrodošlica', film: 'filmovi-i-serije' },
  colors: { main: 0x58b9ff, done: 0x2ecc71, error: 0xed4245 },
  emptyMinutes: 2, // koliko dugo čeka da neko uđe u novi voice kanal
  // Zabranjeni počeci reči ($ na kraju = samo cela reč). Dopuni po potrebi.
  badWords: ['kurac', 'kurc', 'picka', 'picke', 'picko', 'picku$', 'picic', 'jebe', 'jebi', 'jeba', 'zajeb', 'najeb',
    'odjeb', 'govn', 'sranj', 'peder', 'kurv', 'drolj', 'siptar', 'fuck', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'porn', 'sex', 'nazi', 'hitler'],
};

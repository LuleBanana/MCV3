const { MessageFlags, ChannelType, PermissionFlagsBits: P, SlashCommandBuilder, InteractionContextType } = require('discord.js');
const config = require('../config');
const { save, cfg, deny, panel } = require('./store');

// ---------- Komande ----------
const command = (name, description, permission) => {
  const c = new SlashCommandBuilder().setName(name).setDescription(description)
    .setContexts(InteractionContextType.Guild);
  return permission ? c.setDefaultMemberPermissions(permission) : c;
};
const target = (c) => c.addUserOption((o) => o.setName('korisnik').setDescription('Korisnik').setRequired(true));
const reason = (c) => c.addStringOption((o) => o.setName('razlog').setDescription('Razlog').setMaxLength(400));
const channelOption = (name, description) => (o) =>
  o.setName(name).setDescription(description).addChannelTypes(ChannelType.GuildText);
const roleOption = (name, description) => (o) => o.setName(name).setDescription(description);

const commands = [
  command('config', 'Podešavanja bota', P.Administrator)
    .addSubcommand((s) => s.setName('podesi').setDescription('Kanali i uloge')
      .addChannelOption(channelOption('dobrodoslica', 'Kanal za dobrodošlicu'))
      .addChannelOption(channelOption('filmovi', 'Kanal za filmove i serije'))
      .addRoleOption(roleOption('filmmaker', 'Uloga za /film i /serija'))
      .addRoleOption(roleOption('film', 'Uloga koja dobija ping')))
    .addSubcommand((s) => s.setName('igrica-dodaj').setDescription('Dodaj igricu ili joj promeni kategoriju')
      .addStringOption((o) => o.setName('naziv').setDescription('Naziv igrice').setMaxLength(50).setRequired(true))
      .addChannelOption((o) => o.setName('kategorija').setDescription('Kategorija za njene voice kanale')
        .addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
    .addSubcommand((s) => s.setName('igrica-ukloni').setDescription('Ukloni igricu')
      .addStringOption((o) => o.setName('igrica').setDescription('Igrica').setAutocomplete(true).setRequired(true)))
    .addSubcommand((s) => s.setName('igrice').setDescription('Lista igrica i kategorija')),
  command('voice', 'Napravi voice kanal')
    .addStringOption((o) => o.setName('naziv').setDescription('Naziv kanala').setMaxLength(50).setRequired(true))
    .addStringOption((o) => o.setName('igrica').setDescription('Koja igrica').setAutocomplete(true).setRequired(true))
    .addIntegerOption((o) => o.setName('ljudi').setDescription('Koliko ljudi može da uđe')
      .setMinValue(1).setMaxValue(99).setRequired(true)),
  command('editvc', 'Izmeni svoj voice kanal')
    .addStringOption((o) => o.setName('naziv').setDescription('Novi naziv').setMaxLength(50))
    .addStringOption((o) => o.setName('igrica').setDescription('Nova igrica').setAutocomplete(true))
    .addIntegerOption((o) => o.setName('ljudi').setDescription('Novi broj mesta').setMinValue(1).setMaxValue(99)),
  command('film', 'Zakaži gledanje filma'),
  command('serija', 'Zakaži gledanje serije'),
  command('lfg', 'Potraži tim'),
  reason(target(command('kick', 'Izbaci korisnika'))),
  reason(target(command('ban', 'Banuj korisnika'))),
  command('unban', 'Skini ban')
    .addStringOption((o) => o.setName('id').setDescription('ID korisnika').setRequired(true)),
  reason(target(command('timeout', 'Utišaj korisnika'))
    .addIntegerOption((o) => o.setName('minuti').setDescription('Trajanje u minutima')
      .setMinValue(1).setMaxValue(40320).setRequired(true))),
  target(command('untimeout', 'Skini timeout')),
];

async function setup(i) {
  const sub = i.options.getSubcommand();
  if (sub !== 'podesi') return games(i, sub);
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const { guild, options } = i;
  const c = cfg(guild);
  // Izabrano > sačuvano > postojeće po imenu > napravi novo
  for (const [key, option, name] of [['filmmakerRole', 'filmmaker', config.roles.filmmaker], ['filmRole', 'film', config.roles.film]]) {
    const role = options.getRole(option) ?? guild.roles.cache.get(c[key])
      ?? guild.roles.cache.find((r) => r.name.toLowerCase() === name.toLowerCase())
      ?? await guild.roles.create({ name, mentionable: true });
    c[key] = role.id;
  }
  for (const [key, option, name] of [['welcomeChannel', 'dobrodoslica', config.channels.welcome], ['filmChannel', 'filmovi', config.channels.film]]) {
    const channel = options.getChannel(option) ?? guild.channels.cache.get(c[key])
      ?? guild.channels.cache.find((x) => x.name === name && x.type === ChannelType.GuildText)
      ?? await guild.channels.create({ name, type: ChannelType.GuildText });
    c[key] = channel.id;
  }
  save();
  await i.editReply(panel('Podešavanja sačuvana', `**Dobrodošlica**\n<#${c.welcomeChannel}>\n\n**Filmovi i serije**\n<#${c.filmChannel}>\n\n**FilmMaker**\n<@&${c.filmmakerRole}>\n\n**Ping uloga**\n<@&${c.filmRole}>`));
}

async function games(i, sub) {
  const c = cfg(i.guild);
  c.games ??= [];
  const reply = (title, text) => i.reply({ ...panel(title, text), flags: MessageFlags.Ephemeral });
  if (sub === 'igrice') {
    const list = c.games.map((g) => `**${g.name}**\n<#${g.category}>`).join('\n\n');
    return reply('Igrice', list || 'Još nema dodatih igrica.');
  }
  const name = i.options.getString(sub === 'igrica-dodaj' ? 'naziv' : 'igrica').trim();
  const rest = c.games.filter((g) => g.name.toLowerCase() !== name.toLowerCase());
  if (sub === 'igrica-ukloni') {
    if (rest.length === c.games.length) return deny(i, 'Ta igrica nije na listi.');
    c.games = rest;
    save();
    return reply('Sačuvano', `Uklonjena igrica: **${name}**`);
  }
  if (rest.length >= 25) return deny(i, 'Najviše 25 igrica.');
  const category = i.options.getChannel('kategorija').id;
  c.games = [...rest, { name, category }];
  save();
  return reply('Sačuvano', `**${name}**\n<#${category}>`);
}

module.exports = { commands, setup };
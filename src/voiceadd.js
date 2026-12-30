const { ChannelType, MessageFlags } = require('discord.js');
const config = require('../config');
const { db, save, cfg, deny, panel, post } = require('./store');
const { checkName } = require('./namecheck');

const creating = new Set(); // sprečava dva kanala od duplog slanja komande
const findGame = (guild, name) => (cfg(guild).games ?? [])
  .find((g) => g.name.toLowerCase() === name.trim().toLowerCase());
const occupants = (guild, id) => guild.voiceStates.cache.filter((v) => v.channelId === id).size;

const announcement = (channel, data) => panel('Voice kanal',
  `**Naziv**\n${channel.name}\n\n**Igrica**\n${data.game}\n\n**Broj mesta**\n${data.limit}\n\n`
  + `**Organizator**\n<@${data.owner}>\n\n**Pridruži se**\n<#${channel.id}>`);

async function createVoice(i) {
  const name = i.options.getString('naziv').trim().replace(/\s+/g, ' ');
  const limit = i.options.getInteger('ljudi');
  const game = findGame(i.guild, i.options.getString('igrica'));
  if (!game) return deny(i, 'Izaberi igricu sa ponuđene liste. Ako je lista prazna, vlasnik treba da je doda preko /config.');
  const error = checkName(name);
  if (error) return deny(i, error);
  const key = `${i.guildId}:${i.user.id}`;
  const has = Object.entries(db.voice).some(([id, v]) => v.owner === i.user.id && i.guild.channels.cache.has(id));
  if (has || creating.has(key)) return deny(i, 'Već imaš otvoren voice kanal. Izmeni ga preko /editvc.');

  creating.add(key);
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const channel = await i.guild.channels.create({
      name, type: ChannelType.GuildVoice, parent: game.category, userLimit: limit,
    });
    const data = { guild: i.guildId, owner: i.user.id, game: game.name, limit, renames: [] };
    db.voice[channel.id] = data;
    save();
    // ako je već u voice-u, prebaci ga u novi kanal
    if (i.member.voice.channelId) await i.member.voice.setChannel(channel).catch(console.error);
    // kanal u koji niko ne uđe se takođe briše
    setTimeout(() => removeIfEmpty(i.guild, channel.id).catch(console.error), config.emptyMinutes * 60_000);
    const msg = await post(i, announcement(channel, data));
    Object.assign(data, { textChannel: msg.channelId, message: msg.id });
    save();
  } finally {
    creating.delete(key);
  }
}

async function editVoice(i) {
  const channel = i.member.voice.channel;
  const data = channel && db.voice[channel.id];
  if (!data) return deny(i, 'Moraš biti u svom voice kanalu da bi ga menjao/la.');
  if (data.owner !== i.user.id) return deny(i, 'Samo onaj ko je napravio kanal može da ga menja.');

  const name = i.options.getString('naziv')?.trim().replace(/\s+/g, ' ');
  const gameName = i.options.getString('igrica');
  const limit = i.options.getInteger('ljudi');
  if (!name && !gameName && !limit) return deny(i, 'Izaberi šta želiš da promeniš.');
  const changes = {};
  if (name) {
    const error = checkName(name);
    if (error) return deny(i, error);
    // Discord dozvoljava samo 2 promene imena na 10 minuta
    data.renames = data.renames.filter((t) => Date.now() - t < 600_000);
    if (data.renames.length >= 2) return deny(i, 'Naziv može da se promeni najviše 2 puta u 10 minuta.');
    changes.name = name;
  }
  const game = gameName ? findGame(i.guild, gameName) : null;
  if (gameName && !game) return deny(i, 'Izaberi igricu sa ponuđene liste.');
  if (game) changes.parent = game.category;
  if (limit) changes.userLimit = limit;

  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const updated = await channel.edit(changes);
  if (name) data.renames.push(Date.now());
  if (game) data.game = game.name;
  if (limit) data.limit = limit;
  save();
  const text = i.guild.channels.cache.get(data.textChannel);
  await text?.messages.edit(data.message, announcement(updated, data)).catch(() => {});
  await i.editReply(panel('Sačuvano', 'Voice kanal je izmenjen.'));
}

// Briše kanal (i njegovu objavu) kada u njemu nema nikoga
async function removeIfEmpty(guild, id) {
  const data = db.voice[id];
  if (!data || occupants(guild, id) > 0) return;
  const channel = guild.channels.cache.get(id);
  if (channel) await channel.delete();
  delete db.voice[id];
  save();
  const text = guild.channels.cache.get(data.textChannel);
  await text?.messages.delete(data.message).catch(() => {});
}

// Posle restarta bota počisti prazne kanale
async function cleanupVoice(client) {
  for (const [id, data] of Object.entries(db.voice)) {
    const guild = client.guilds.cache.get(data.guild);
    if (guild) await removeIfEmpty(guild, id).catch(console.error);
  }
}

async function suggestGames(i) {
  const typed = i.options.getFocused().toLowerCase();
  await i.respond((cfg(i.guild).games ?? [])
    .filter((g) => g.name.toLowerCase().includes(typed))
    .slice(0, 25).map((g) => ({ name: g.name, value: g.name })));
}

module.exports = { createVoice, editVoice, removeIfEmpty, cleanupVoice, suggestGames };

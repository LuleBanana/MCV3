const { ActionRowBuilder, ButtonStyle, escapeMarkdown } = require('discord.js');
const { db, deny, button, panel } = require('./store');

// ---------- LFG ----------
function lfgMessage(member) {
  const text = `**${escapeMarkdown(member.displayName)}** traži tim.`;
  const voice = member.voice.channel;
  if (voice) return { ...panel('Traži se tim', `${text}\n\n**Voice kanal**\n${voice.url}`), components: [] };
  const row = new ActionRowBuilder().addComponents(button('lfg:join', 'Pridruži se', ButtonStyle.Primary));
  return { ...panel('Traži se tim', text), components: [row] };
}

async function joinLfg(i) {
  const key = Object.keys(db.lfg).find((k) => db.lfg[k].message === i.message.id);
  if (!key) return deny(i, 'Ova objava više nije aktivna.');
  const author = key.split(':')[1];
  if (author === i.user.id) return deny(i, 'Ne možeš da se pridružiš sam/a sebi.');
  await i.deferUpdate();
  await i.channel.send({
    content: `<@${author}>`,
    ...panel('Novi saigrač', `${i.user} želi da se pridruži tvom timu.`),
    allowedMentions: { users: [author] },
  });
}

module.exports = { lfgMessage, joinLfg };

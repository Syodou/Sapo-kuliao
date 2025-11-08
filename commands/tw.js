import { SlashCommandBuilder } from "discord.js";
import fs from "fs";

const file = "./suscripciones.json";

function loadSubs() {
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function saveSubs(data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

export default {
    data: new SlashCommandBuilder()
        .setName("tw")
        .setDescription("Gestión de suscripciones a tweets")
        .addSubcommand(sub =>
            sub
                .setName("subscribe")
                .setDescription("Suscribirse a los tweets de una cuenta")
                .addStringOption(opt =>
                    opt.setName("cuenta")
                        .setDescription("Usuario de Twitter sin @")
                        .setRequired(true)
                )
                .addChannelOption(opt =>
                    opt.setName("canal")
                        .setDescription("Canal donde enviar los tweets")
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub
                .setName("unsubscribe")
                .setDescription("Eliminar suscripción")
                .addStringOption(opt =>
                    opt.setName("cuenta")
                        .setDescription("Usuario de Twitter sin @")
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub
                .setName("list")
                .setDescription("Lista todas las suscripciones")
        ),

    async execute(interaction) {
        const subs = loadSubs();
        const subcommand = interaction.options.getSubcommand();

        // SUBSCRIBE
        if (subcommand === "subscribe") {
            const username = interaction.options.getString("cuenta").toLowerCase();
            const canal = interaction.options.getChannel("canal");

            if (subs.some(s => s.username === username && s.channelId === canal.id)) {
                return interaction.reply({ content: "Ya sigo esa cuenta en ese canal.", ephemeral: true });
            }

            subs.push({
                username,
                channelId: canal.id,
                lastTweetId: "0"
            });

            saveSubs(subs);

            return interaction.reply(
                `Listo, ahora sigo a **${username}** y enviaré tweets a ${canal}.`
            );
        }

        // UNSUBSCRIBE
        if (subcommand === "unsubscribe") {
            const username = interaction.options.getString("cuenta").toLowerCase();

            const newSubs = subs.filter(s => s.username !== username);

            saveSubs(newSubs);

            return interaction.reply(`Subscripciones de **${username}** eliminadas.`);
        }

        // LIST
        if (subcommand === "list") {
            if (subs.length === 0)
                return interaction.reply("No hay suscripciones aún.");

            const lista = subs.map(s => `• **${s.username}** → <#${s.channelId}>`).join("\n");

            return interaction.reply(lista);
        }
    }
};

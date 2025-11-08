import { Client, GatewayIntentBits, REST, Routes } from "discord.js";
import dotenv from "dotenv";
import fs from "fs";
import axios from "axios";
import twCmd from "./commands/tw.js";

dotenv.config();

const file = "./suscripciones.json";

function loadSubs() {
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function saveSubs(data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

async function obtenerUsuario(username) {
    const res = await axios.get(
        `https://api.twitter.com/2/users/by/username/${username}`,
        {
            headers: { Authorization: `Bearer ${process.env.TWITTER_BEARER}` }
        }
    );
    return res.data.data;
}

async function obtenerTweets(id) {
    const res = await axios.get(
        `https://api.twitter.com/2/users/${id}/tweets?max_results=5&tweet.fields=created_at`,
        {
            headers: { Authorization: `Bearer ${process.env.TWITTER_BEARER}` }
        }
    );
    return res.data.data || [];
}

// Revisor de tweets
async function revisar() {
    const subs = loadSubs();

    for (const s of subs) {
        try {
            const user = await obtenerUsuario(s.username);
            const tweets = await obtenerTweets(user.id);

            if (!tweets.length) continue;

            const nuevo = tweets.find(t => t.id !== s.lastTweetId);

            if (nuevo) {
                const canal = client.channels.cache.get(s.channelId);

                await canal.send(
                    `Nuevo tweet de **${s.username}**:\nhttps://twitter.com/${s.username}/status/${nuevo.id}`
                );

                s.lastTweetId = nuevo.id;
            }

        } catch (err) {
            console.log("Error revisando", s.username, err.response?.data || err);
        }
    }

    saveSubs(subs);
}

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

client.once("ready", async () => {
    console.log("Bot iniciado como " + client.user.tag);

    // Registrar slash commands
    const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

    await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
        { body: [twCmd.data.toJSON()] }
    );

    console.log("Comandos registrados.");

    // Revisar cada minuto
    setInterval(revisar, 60_000);
});

client.on("interactionCreate", async i => {
    if (!i.isChatInputCommand()) return;

    if (i.commandName === "tw") {
        return twCmd.execute(i);
    }
});

client.login(process.env.DISCORD_TOKEN);

require('dotenv').config();
const fs = require('fs');
const supabase = require('./supabase');
const { Client, GatewayIntentBits, Collection, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, PermissionFlagsBits, Events } = require('discord.js');
const discordTranscripts = require('discord-html-transcripts');

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMembers, GatewayIntentBits.MessageContent] });

client.commands = new Collection();
const commandFiles = fs.readdirSync('./commands').filter(file => file.endsWith('.js'));
for (const file of commandFiles) {
    const command = require(`./commands/${file}`);
    client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, async readyClient => {
    console.log(`✅ Ready! Logged in as ${readyClient.user.tag}`);
    const commandsData = Array.from(client.commands.values()).map(cmd => cmd.data.toJSON());
    await readyClient.application.commands.set(commandsData);
    console.log('Successfully registered global application commands.');
});

// Helper function to get config for a server
async function getServerConfig(guildId) {
    const { data, error } = await supabase
        .from('server_configurations')
        .select('*')
        .eq('guild_id', guildId)
        .single();
    if (error && error.code !== 'PGRST116') console.error('Error fetching server config:', error);
    return data;
}

client.on(Events.InteractionCreate, async interaction => {
    // Get server-specific configuration first
    const config = await getServerConfig(interaction.guild.id);
    if (!config && interaction.isCommand() && interaction.commandName !== 'setup') {
        return interaction.reply({ content: 'The ticket system has not been set up on this server yet. An administrator must run the `/setup` command first.', ephemeral: true });
    }

    if (interaction.isCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;
        try {
            await command.execute(interaction);
        } catch (error) {
            console.error(`Error executing command ${interaction.commandName}:`, error);
            if (interaction.deferred || interaction.replied) await interaction.editReply({ content: 'There was an error while executing this command!', ephemeral: true });
            else await interaction.reply({ content: 'There was an error while executing this command!', ephemeral: true });
        }
    } else if (interaction.isStringSelectMenu()) {
        if (interaction.customId === 'create_ticket_menu') {
            await handleTicketCreation(interaction, config);
        }
    } else if (interaction.isButton()) {
        if (interaction.customId === 'close_ticket') {
            await handleTicketClose(interaction, config);
        } else if (interaction.customId.startsWith('rate_')) {
            await handleRating(interaction);
        }
    }
});

async function handleTicketCreation(interaction, config) {
    const { user, guild } = interaction;
    const department = interaction.values[0];

    const { data: blacklistedUser } = await supabase.from('blacklist').select('user_id').eq('guild_id', guild.id).eq('user_id', user.id).single();
    if (blacklistedUser) return interaction.reply({ content: 'You are blacklisted from creating tickets.', ephemeral: true });

    await interaction.deferReply({ ephemeral: true });
    
    try {
        const supportRole = guild.roles.cache.get(config.support_role_id);
        const category = guild.channels.cache.get(config.ticket_category_id);

        const ticketChannel = await guild.channels.create({
            name: `${department}-${user.username.substring(0, 20)}`,
            type: ChannelType.GuildText,
            parent: category,
            permissionOverwrites: [
                { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
                { id: supportRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
            ],
        });

        const { data: newTicket, error } = await supabase.from('tickets').insert({ guild_id: guild.id, channel_id: ticketChannel.id, creator_id: user.id, department: department }).select().single();
        if (error) throw error;
        
        await ticketChannel.setTopic(`Creator ID: ${user.id}. Ticket ID: ${newTicket.id}`);
        const embed = new EmbedBuilder().setTitle(`Ticket for ${user.username}`).setDescription(`Welcome to the **${department}** department! Please describe your issue.`).setColor(0x2ECC71);
        const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('close_ticket').setLabel('Close Ticket').setStyle(ButtonStyle.Danger).setEmoji('🔒'));
        await ticketChannel.send({ content: `${user} ${supportRole}`, embeds: [embed], components: [row] });
        
        const logsChannel = guild.channels.cache.get(config.logs_channel_id);
        if(logsChannel) {
            const logEmbed = new EmbedBuilder().setColor(0x3498DB).setTitle("Ticket Created").addFields({ name: "Created by", value: `${user.tag}`, inline: true }, { name: "Channel", value: `${ticketChannel}`, inline: true }, { name: "Department", value: department, inline: true }).setTimestamp();
            logsChannel.send({ embeds: [logEmbed] });
        }
        await interaction.editReply({ content: `Your ticket has been created in ${ticketChannel}` });
    } catch (error) {
        console.error('Error creating ticket:', error);
        await interaction.editReply({ content: 'An error occurred. Please ensure all settings from `/setup` are correct.' });
    }
}

async function handleTicketClose(interaction, config) {
    const { user, guild } = interaction;
    
    const { data: ticketData } = await supabase.from('tickets').select('creator_id').eq('channel_id', interaction.channel.id).single();
    if (!ticketData) return interaction.reply({ content: 'This is not a valid ticket channel.', ephemeral: true });

    const member = await guild.members.fetch(user.id);
    const supportRole = guild.roles.cache.get(config.support_role_id);
    if (!member.roles.cache.has(supportRole.id) && !member.permissions.has(PermissionFlagsBits.Administrator) && user.id !== ticketData.creator_id) {
        return interaction.reply({ content: 'You do not have permission to close this ticket.', ephemeral: true });
    }
    
    await interaction.deferUpdate();
    await interaction.channel.send('Saving transcript and closing this ticket...');
    
    try {
        const transcriptAttachment = await discordTranscripts.createTranscript(interaction.channel, { returnType: 'attachment', filename: `${interaction.channel.name}-transcript.html`, poweredBy: false });
        
        const { error } = await supabase.from('tickets').update({ status: 'closed', closed_at: new Date() }).eq('channel_id', interaction.channel.id);
        if (error) throw error;
        
        const logsChannel = guild.channels.cache.get(config.logs_channel_id);
        if(logsChannel) {
            const logEmbed = new EmbedBuilder().setColor(0xE74C3C).setTitle("Ticket Closed").addFields({ name: "Closed by", value: `${user.tag}`, inline: true }, { name: "Channel", value: `${interaction.channel.name}`, inline: true }).setTimestamp();
            await logsChannel.send({ embeds: [logEmbed], files: [transcriptAttachment] });
        }
        
        if (user.id !== ticketData.creator_id) {
            const creator = await client.users.fetch(ticketData.creator_id).catch(() => null);
            if (creator) {
                const ratingEmbed = new EmbedBuilder().setTitle('Support Feedback').setDescription('Your ticket has been closed. Please rate the support you received!').setColor(0x5865F2);
                const ratingButtons = new ActionRowBuilder().addComponents(...[1, 2, 3, 4, 5].map(rating => new ButtonBuilder().setCustomId(`rate_${ticketData.id}_${rating}`).setLabel('⭐'.repeat(rating)).setStyle(ButtonStyle.Primary)));
                await creator.send({ embeds: [ratingEmbed], components: [ratingButtons] }).catch(() => {});
            }
        }
        setTimeout(() => interaction.channel.delete(), 5000);
    } catch (error) {
        console.error('FATAL ERROR during ticket closure:', error);
        await interaction.channel.send({ content: 'An error occurred while closing the ticket.' });
    }
}

async function handleRating(interaction) {
    await interaction.deferUpdate();
    const [_, ticketId, rating] = interaction.customId.split('_');
    const { user, guild } = interaction;
    try {
        await supabase.from('ratings').insert({ ticket_id: parseInt(ticketId), guild_id: guild.id, user_id: user.id, rating: parseInt(rating) });
        const thankYouEmbed = new EmbedBuilder().setTitle('Feedback Submitted').setDescription(`Thank you! You rated your experience as **${rating} out of 5 stars**.`).setColor(0x2ECC71);
        const disabledComponents = interaction.message.components.map(row => {
            row.components.forEach(component => component.setDisabled(true));
            return row;
        });
        await interaction.editReply({ embeds: [thankYouEmbed], components: disabledComponents });
    } catch(error) {
        console.error('Error saving rating:', error);
        await interaction.editReply({ content: 'There was an error submitting your feedback.'});
    }
}

client.login(process.env.DISCORD_TOKEN);
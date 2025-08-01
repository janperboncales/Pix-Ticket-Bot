const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const supabase = require('../supabase');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('adduser')
        .setDescription('Adds a user to the current ticket.')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The user to add to the ticket')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // For staff

    async execute(interaction) {
        const targetUser = interaction.options.getUser('user');
        const channel = interaction.channel;

        // 1. Verify this is a ticket channel by checking the database
        const { data: ticketData, error: ticketError } = await supabase
            .from('tickets')
            .select('id, status')
            .eq('channel_id', channel.id)
            .single();

        if (ticketError || !ticketData) {
            return interaction.reply({ content: 'This command can only be used in a valid ticket channel.', ephemeral: true });
        }

        if (ticketData.status === 'closed') {
            return interaction.reply({ content: 'This ticket is closed and cannot be modified.', ephemeral: true });
        }

        // 2. Check if the user is already in the channel
        if (channel.permissionsFor(targetUser.id).has(PermissionFlagsBits.ViewChannel)) {
            return interaction.reply({ content: `${targetUser.tag} is already in this ticket.`, ephemeral: true });
        }

        try {
            // 3. Add the user to the channel
            await channel.permissionOverwrites.edit(targetUser.id, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true,
                AttachFiles: true,
            });

            // 4. Send a confirmation message
            const successEmbed = new EmbedBuilder()
                .setColor(0x2ECC71) // Green
                .setDescription(`✅ ${targetUser} has been added to the ticket by ${interaction.user}.`);
            
            await channel.send({ embeds: [successEmbed] });
            return interaction.reply({ content: 'User successfully added.', ephemeral: true });

        } catch (error) {
            console.error('Failed to add user to ticket:', error);
            return interaction.reply({ content: 'An error occurred while trying to add the user. Please check my permissions.', ephemeral: true });
        }
    },
};
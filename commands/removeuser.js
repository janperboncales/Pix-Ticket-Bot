const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const supabase = require('../supabase');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removeuser')
        .setDescription('Removes a user from the current ticket.')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The user to remove from the ticket')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // For staff

    async execute(interaction) {
        const targetUser = interaction.options.getUser('user');
        const channel = interaction.channel;

        // 1. Verify this is a ticket channel
        const { data: ticketData, error: ticketError } = await supabase
            .from('tickets')
            .select('id, creator_id, status')
            .eq('channel_id', channel.id)
            .single();

        if (ticketError || !ticketData) {
            return interaction.reply({ content: 'This command can only be used in a valid ticket channel.', ephemeral: true });
        }

        if (ticketData.status === 'closed') {
            return interaction.reply({ content: 'This ticket is closed and cannot be modified.', ephemeral: true });
        }

        // 2. Prevent removing the ticket creator
        if (targetUser.id === ticketData.creator_id) {
            return interaction.reply({ content: 'You cannot remove the person who created the ticket.', ephemeral: true });
        }

        // 3. Check if the user is actually in the channel
        if (!channel.permissionsFor(targetUser.id).has(PermissionFlagsBits.ViewChannel)) {
            return interaction.reply({ content: `${targetUser.tag} is not in this ticket.`, ephemeral: true });
        }

        try {
            // 4. Remove the user's permissions for the channel
            await channel.permissionOverwrites.delete(targetUser.id);

            // 5. Send a confirmation message
            const successEmbed = new EmbedBuilder()
                .setColor(0xE74C3C) // Red
                .setDescription(`❌ ${targetUser} has been removed from the ticket by ${interaction.user}.`);
            
            await channel.send({ embeds: [successEmbed] });
            return interaction.reply({ content: 'User successfully removed.', ephemeral: true });

        } catch (error) {
            console.error('Failed to remove user from ticket:', error);
            return interaction.reply({ content: 'An error occurred while trying to remove the user.', ephemeral: true });
        }
    },
};
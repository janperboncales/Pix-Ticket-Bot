const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const supabase = require('../supabase');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('claim')
        .setDescription('Claims the current ticket.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // For support staff
    async execute(interaction) {
        // Check if it's a valid ticket channel from our database
        const { data: ticketData, error: ticketError } = await supabase
            .from('tickets')
            .select('*')
            .eq('channel_id', interaction.channel.id)
            .single();

        if (ticketError || !ticketData) {
            return interaction.reply({ content: 'This is not a valid ticket channel.', ephemeral: true });
        }
        
        if (ticketData.claimed_by) {
            return interaction.reply({ content: `This ticket has already been claimed by <@${ticketData.claimed_by}>.`, ephemeral: true });
        }

        // Update the database
        const { error: updateError } = await supabase
            .from('tickets')
            .update({ claimed_by: interaction.user.id })
            .eq('channel_id', interaction.channel.id);
            
        if (updateError) {
             console.error('Error claiming ticket:', updateError);
             return interaction.reply({ content: 'Failed to claim the ticket.', ephemeral: true });
        }

        const claimEmbed = new EmbedBuilder()
            .setColor(0xFFA500) // Orange
            .setDescription(`🎟️ This ticket has been claimed by ${interaction.user}.`);

        await interaction.channel.send({ embeds: [claimEmbed] });
        return interaction.reply({ content: 'Ticket claimed!', ephemeral: true });
    },
};
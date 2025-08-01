const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const supabase = require('../supabase');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist')
        .setDescription('Blacklists a user from creating tickets.')
        .addUserOption(option => option.setName('user').setDescription('The user to blacklist').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('The reason for the blacklist').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const targetUser = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided.';

        const { error } = await supabase
            .from('blacklist')
            .insert({ 
                user_id: targetUser.id, 
                reason: reason,
                blacklisted_by: interaction.user.id 
            });

        if (error) {
            if (error.code === '23505') { // Unique constraint violation
                return interaction.reply({ content: `${targetUser.tag} is already blacklisted.`, ephemeral: true });
            }
            console.error('Error blacklisting user:', error);
            return interaction.reply({ content: 'An error occurred while blacklisting the user.', ephemeral: true });
        }
        
        return interaction.reply({ content: `Successfully blacklisted ${targetUser.tag}.`, ephemeral: true });
    },
};
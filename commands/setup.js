const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const supabase = require('../supabase');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Sets up or updates the ticket system for this server.')
        .addRoleOption(option =>
            option.setName('support-role')
                .setDescription('The role for support staff.')
                .setRequired(true))
        .addChannelOption(option =>
            option.setName('ticket-category')
                .setDescription('The category where new tickets will be created.')
                .addChannelTypes(ChannelType.GuildCategory)
                .setRequired(true))
        .addChannelOption(option =>
            option.setName('logs-channel')
                .setDescription('The channel where ticket logs will be sent.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        
    async execute(interaction) {
        const supportRole = interaction.options.getRole('support-role');
        const ticketCategory = interaction.options.getChannel('ticket-category');
        const logsChannel = interaction.options.getChannel('logs-channel');

        await interaction.deferReply({ ephemeral: true });

        const { error } = await supabase
            .from('server_configurations')
            .upsert({ 
                guild_id: interaction.guild.id,
                support_role_id: supportRole.id,
                ticket_category_id: ticketCategory.id,
                logs_channel_id: logsChannel.id,
                // *** THIS IS THE FIX ***
                // We are now including the ID of the user who ran the command.
                setup_by: interaction.user.id 
            });

        if (error) {
            console.error('Error saving server configuration:', error);
            return interaction.editReply('❌ Failed to save the configuration to the database.');
        }
        
        await interaction.editReply('✅ Configuration saved successfully! The ticket system is now active. You can now use `/ticket-panel` to deploy the creation panel.');
    },
};
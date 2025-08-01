const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket-panel')
        .setDescription('Creates the ticket creation panel in the current channel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const embed = new EmbedBuilder().setColor(0x5865F2).setTitle('Create a Support Ticket').setDescription('Please select a category below to open a ticket.');
        const selectMenu = new StringSelectMenuBuilder().setCustomId('create_ticket_menu').setPlaceholder('Choose a department...').addOptions(
            new StringSelectMenuOptionBuilder().setLabel('General Support').setDescription('For general questions and help.').setValue('support').setEmoji('❓'),
            new StringSelectMenuOptionBuilder().setLabel('Billing Inquiry').setDescription('For questions about purchases.').setValue('billing').setEmoji('💳'),
            new StringSelectMenuOptionBuilder().setLabel('Report a User').setDescription('Report a user breaking the rules.').setValue('report').setEmoji('🚫')
        );
        const row = new ActionRowBuilder().addComponents(selectMenu);
        await interaction.channel.send({ embeds: [embed], components: [row] });
        await interaction.reply({ content: 'Ticket panel created!', ephemeral: true });
    },
};
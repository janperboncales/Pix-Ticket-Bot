const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    // Command metadata
    data: new SlashCommandBuilder()
        .setName('pcmd')
        .setDescription('Lists all available bot commands for staff.')
        // This makes the command only visible to members with the "Manage Messages" permission.
        // This is a good general permission for support staff.
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    // The execution logic
    async execute(interaction) {
        // We can access all registered commands through the client object attached to the interaction.
        const commands = interaction.client.commands;

        // We use .map() to format each command into a nice string and then .join('\n')
        // to put each command on a new line.
        const commandList = commands.map(cmd => {
            // The backticks ` ` create a code block format in Discord.
            return `\`/${cmd.data.name}\` - ${cmd.data.description}`;
        }).join('\n');

        // Create a professional-looking embed to display the list.
        const embed = new EmbedBuilder()
            .setTitle('🛠️ Pixode Ticket System Commands')
            .setDescription(commandList)
            .setColor(0x5865F2) // A nice blue/purple color
            .setFooter({ text: 'This message is only visible to you.' });

        // Send the reply. The "ephemeral: true" flag is what makes it visible
        // only to the user who ran the command.
        await interaction.reply({ embeds: [embed], ephemeral: true });
    },
};
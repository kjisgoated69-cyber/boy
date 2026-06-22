const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
  StringSelectMenuBuilder
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const SUPPORT_ROLE_ID = "1512740714398744617";
const TICKET_CATEGORY_ID = "1513440204529209375";

const userSelections = new Map();
const activeClaims = new Map();

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
});

// ================= MESSAGE COMMANDS =================
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  const cmd = message.content.toLowerCase();

  // ================= PANEL =================
  if (cmd === ".panel") {

    const embed = new EmbedBuilder()
      .setColor("#8A2BE2")
      .setTitle("🛒 RiftMart Premium Support & Order System")
      .setDescription(
        "Welcome to the **RiftMart Professional Support & Order Management System**.\n\n" +
        "To ensure a smooth, organized, and efficient experience, please select the most relevant category from the dropdown menu below.\n\n" +
        "Once selected, you will be asked to provide detailed product information so our support team can assist you with accuracy and priority."
      );

    const menu = new StringSelectMenuBuilder()
      .setCustomId("ticket_select")
      .setPlaceholder("📂 Select the category that best matches your request")
      .addOptions([
        { label: "Minecraft Services", value: "minecraft", emoji: "🎮" },
        { label: "Discord Nitro", value: "nitro", emoji: "💎" },
        { label: "Server Decorations", value: "decoration", emoji: "🎨" },
        { label: "Other Requests", value: "other", emoji: "📦" }
      ]);

    return message.channel.send({
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(menu)]
    });
  }

  // ================= DONE =================
  if (cmd === ".done") {

    const embed = new EmbedBuilder()
      .setColor("#00ff88")
      .setTitle("✅ Order Successfully Completed")
      .setDescription(
        "We are pleased to inform you that your order has been successfully completed and processed by our support team.\n\n" +
        "We sincerely appreciate your trust in **RiftMart Services** and hope that your experience was smooth, fast, and satisfactory.\n\n" +
        "If you have a moment, we would highly appreciate your feedback to help us improve our service quality even further."
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("leave_feedback")
        .setLabel("⭐ Submit Detailed Feedback")
        .setStyle(ButtonStyle.Success)
    );

    return message.channel.send({ embeds: [embed], components: [row] });
  }

  // ================= CLOSE =================
  if (cmd === ".close") {

    if (!message.member.roles.cache.has(SUPPORT_ROLE_ID)) {
      return message.reply("🚫 You do not have sufficient permissions to close this ticket. Only authorized support staff can perform this action.");
    }

    await message.reply("🔒 This ticket is now being securely closed. The user will no longer have access to this conversation.");

    await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, {
      ViewChannel: false
    });

    return message.channel.send(
      "🔒 This ticket has been officially closed and is now hidden from the user. It remains accessible to staff for review if needed."
    );
  }

  // ================= DELETE =================
  if (cmd === ".delete") {

    if (!message.member.roles.cache.has(SUPPORT_ROLE_ID)) {
      return message.reply("🚫 You do not have permission to permanently delete this ticket.");
    }

    await message.reply("🗑️ This ticket will be permanently deleted in a few seconds. This action cannot be undone.");

    setTimeout(() => {
      message.channel.delete().catch(() => {});
    }, 3000);
  }
});

// ================= INTERACTIONS =================
client.on("interactionCreate", async (interaction) => {

  // ================= CATEGORY SELECT =================
  if (interaction.isStringSelectMenu()) {

    const category = interaction.values[0];
    userSelections.set(interaction.user.id, { category });

    const modal = new ModalBuilder()
      .setCustomId("product_modal")
      .setTitle("Detailed Product Information");

    const input = new TextInputBuilder()
      .setCustomId("product")
      .setLabel("Please describe the product/service you need")
      .setStyle(TextInputStyle.Short)
      .setPlaceholder("Example: Minecraft server setup / Nitro gift / logo design")
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(input));

    return interaction.showModal(modal);
  }

  // ================= CREATE TICKET =================
  if (interaction.isModalSubmit()) {

    const data = userSelections.get(interaction.user.id);
    if (!data) {
      return interaction.reply({
        content: "⚠️ Your session has expired. Please start again from the panel.",
        ephemeral: true
      });
    }

    const category = data.category;
    const product = interaction.fields.getTextInputValue("product");

    const safeProduct = product
      .toLowerCase()
      .replace(/ /g, "-")
      .replace(/[^a-z0-9-]/g, "");

    const channelName =
      `ticket-${category}-${safeProduct}-${interaction.user.username}`;

    const channel = await interaction.guild.channels.create({
      name: channelName,
      parent: TICKET_CATEGORY_ID,
      permissionOverwrites: [
        {
          id: interaction.guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        },
        {
          id: SUPPORT_ROLE_ID,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        }
      ]
    });

    const buttons = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("claim").setLabel("📌 Claim Ticket").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("unclaim").setLabel("📤 Release Ticket").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("close").setLabel("🔒 Close Ticket").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("delete").setLabel("🗑️ Delete Ticket").setStyle(ButtonStyle.Danger)
    );

    const embed = new EmbedBuilder()
      .setColor("#8A2BE2")
      .setTitle("🎫 New Support Ticket Successfully Created")
      .setDescription(
        `Hello <@${interaction.user.id}>,\n\n` +
        "Your support request has been successfully registered in our system.\n\n" +
        `📂 Category Selected: **${category.toUpperCase()}**\n` +
        `📦 Product/Request Details: **${product}**\n\n` +
        "Please provide any additional information that may help our support team resolve your request quickly and efficiently."
      );

    await channel.send({
      content: `<@${interaction.user.id}> <@&${SUPPORT_ROLE_ID}>`,
      embeds: [embed],
      components: [buttons]
    });

    userSelections.delete(interaction.user.id);

    return interaction.reply({
      content: `✅ Your ticket has been successfully created: ${channel}`,
      ephemeral: true
    });
  }

  // ================= BUTTONS =================
  if (interaction.isButton()) {

    // ================= CLAIM =================
    if (interaction.customId === "claim") {

      if (!interaction.member.roles.cache.has(SUPPORT_ROLE_ID)) {
        return interaction.reply({
          content: "🚫 Only verified support staff are authorized to claim tickets.",
          ephemeral: true
        });
      }

      if (activeClaims.has(interaction.channel.id)) {
        return interaction.reply({
          content: "⚠️ This ticket has already been claimed by another staff member.",
          ephemeral: true
        });
      }

      activeClaims.set(interaction.channel.id, interaction.user.id);

      if (!interaction.channel.name.startsWith("✅-")) {
        await interaction.channel.setName(`✅-${interaction.channel.name}`);
      }

      return interaction.reply(
        `📌 This ticket has been successfully claimed by **${interaction.user.tag}**. They will now handle this request professionally.`
      );
    }

    // ================= UNCLAIM =================
    if (interaction.customId === "unclaim") {

      if (!interaction.member.roles.cache.has(SUPPORT_ROLE_ID)) {
        return interaction.reply({
          content: "🚫 Only authorized support staff can unclaim tickets.",
          ephemeral: true
        });
      }

      if (!activeClaims.has(interaction.channel.id)) {
        return interaction.reply({
          content: "⚠️ This ticket is not currently claimed by any staff member.",
          ephemeral: true
        });
      }

      activeClaims.delete(interaction.channel.id);

      const newName = interaction.channel.name.replace("✅-", "");
      await interaction.channel.setName(newName);

      return interaction.reply(
        `📤 The ticket has been released by **${interaction.user.tag}** and is now available for other support staff members to handle.`
      );
    }

    // ================= CLOSE =================
    if (interaction.customId === "close") {

      await interaction.reply(
        "🔒 This ticket is now being closed. The user will lose access, but the ticket will remain available for staff review."
      );

      await interaction.channel.permissionOverwrites.edit(interaction.user.id, {
        ViewChannel: false,
        SendMessages: false
      });

      return interaction.channel.send(
        "🔒 The ticket has been successfully closed and is now hidden from the user. Staff can still access it if required."
      );
    }

    // ================= DELETE =================
    if (interaction.customId === "delete") {

      if (!interaction.member.roles.cache.has(SUPPORT_ROLE_ID)) {
        return interaction.reply({
          content: "🚫 Only support staff can permanently delete tickets.",
          ephemeral: true
        });
      }

      await interaction.reply(
        "🗑️ This ticket is being permanently deleted. This action is irreversible and will remove all access immediately."
      );

      setTimeout(() => {
        interaction.channel.delete().catch(() => {});
      }, 3000);
    }
  }
});

// ================= LOGIN =================
require("dotenv").config();
client.login(process.env.TOKEN);
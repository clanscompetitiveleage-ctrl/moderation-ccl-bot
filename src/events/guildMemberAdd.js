// Event handler for when a member joins the guild
module.exports = async (member) => {
  try {
    // Placeholder: Add event handling as needed
    console.log(`${member.user.tag} joined the server`);
  } catch (error) {
    console.error('Error in guildMemberAdd:', error);
  }
};

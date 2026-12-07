// Event handler for when a member leaves the guild
module.exports = async (member) => {
  try {
    // Placeholder: Add event handling as needed
    console.log(`${member.user.tag} left the server`);
  } catch (error) {
    console.error('Error in guildMemberRemove:', error);
  }
};

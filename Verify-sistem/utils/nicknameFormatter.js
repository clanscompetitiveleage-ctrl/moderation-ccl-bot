/**
 * Nickname Formatter - System with 5 preset options
 * 
 * The 5 available options are:
 * option1: Display Name (@Roblox Username)
 * option2: Roblox Username
 * option3: Roblox Display Name
 * option4: Discord Username
 * option5: Discord Global Name
 */

/**
 * Generate nickname according to selected option
 * @param {string} option - Preset option (option1-5)
 * @param {string} discordUsername - Discord username
 * @param {string} robloxUsername - Roblox username
 * @param {string} robloxDisplayName - Roblox display name
 * @param {string} discordGlobalName - Discord global name
 * @returns {string} - Formatted nickname
 */
function generateNickname(option, discordUsername, robloxUsername, robloxDisplayName = null, discordGlobalName = null) {
  let nickname = '';

  switch (option) {
    case 'option1':
      // Display Name (@Roblox Username)
      nickname = `${robloxDisplayName || robloxUsername} (@${robloxUsername})`;
      break;

    case 'option2':
      // Roblox Username
      nickname = robloxUsername;
      break;

    case 'option3':
      // Roblox Display Name
      nickname = robloxDisplayName || robloxUsername;
      break;

    case 'option4':
      // Discord Username
      nickname = discordUsername;
      break;

    case 'option5':
      // Discord Global Name
      nickname = discordGlobalName || discordUsername;
      break;

    default:
      nickname = robloxUsername;
  }

  // Limit to 32 characters (Discord limit)
  return nickname.substring(0, 32);
}

/**
 * Get option description
 * @param {string} option - Option (option1-5)
 * @returns {string} - Description
 */
function getOptionDescription(option) {
  const descriptions = {
    option1: 'Display Name (@Roblox Username)',
    option2: 'Roblox Username',
    option3: 'Roblox Display Name',
    option4: 'Discord Username',
    option5: 'Discord Global Name',
    disabled: 'Nicknames disabled'
  };

  return descriptions[option] || 'Unknown option';
}

/**
 * Get example nickname
 * @param {string} option - Option (option1-5)
 * @returns {string} - Example
 */
function getExampleNickname(option) {
  const examples = {
    option1: 'MaxGamer (@JuanPithoRiko)',
    option2: 'JuanPithoRiko',
    option3: 'MaxGamer',
    option4: 'gordo_bailando',
    option5: 'Gordo Bailando',
    disabled: 'No changes'
  };

  return examples[option] || 'N/A';
}

/**
 * Check if current nickname matches the protected one
 * @param {string} currentNickname - Current user nickname
 * @param {string} protectedNickname - Protected nickname saved
 * @returns {boolean} - True if they're equal
 */
function isNicknameChanged(currentNickname, protectedNickname) {
  if (!protectedNickname) return false;
  return currentNickname !== protectedNickname;
}

module.exports = {
  generateNickname,
  getOptionDescription,
  getExampleNickname,
  isNicknameChanged,
};

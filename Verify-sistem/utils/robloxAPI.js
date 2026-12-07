const axios = require('axios');

/**
 * Roblox API Client
 * Available endpoints:
 * - Verify user by username
 * - Get profile information
 * - Verify group membership
 * - Check group ranks
 */

const ROBLOX_BASE_URL = 'https://users.roblox.com/v1';
const ROBLOX_GROUPS_URL = 'https://groups.roblox.com/v1';
const ROBLOX_API_URL = 'https://api.roblox.com/users';

/**
 * Calculate Roblox account age in days
 * @param {string} createdDate - ISO date string from Roblox API
 * @returns {number} Age in days
 */
function getRobloxAccountAge(createdDate) {
  const accountCreated = new Date(createdDate);
  const now = new Date();
  const diffMs = now - accountCreated;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return diffDays;
}

/**
 * Verify if a Roblox user exists (with retries)
 * @param {string} username - Roblox username
 * @param {number} retries - Number of retries (default: 3)
 * @returns {Promise<Object>} User information
 */
async function verifyRobloxUser(username, retries = 3) {
  try {
    const response = await axios.post(
      `${ROBLOX_BASE_URL}/usernames/users`,
      {
        usernames: [username],
        excludeBannedUsers: false
      },
      {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      }
    );

    if (response.data.data && response.data.data.length > 0) {
      const user = response.data.data[0];
      
      if (user && user.id) {
        return {
          valid: true,
          userId: user.id,
          username: user.name,
          displayName: user.displayName
        };
      }
    }

    return {
      valid: false,
      error: 'User not found on Roblox'
    };
  } catch (error) {
    if (retries > 0) {
      console.warn(`⚠️ Error connecting to Roblox API. Retrying... (${retries} attempts remaining)`);
      await new Promise(resolve => setTimeout(resolve, 1000));
      return verifyRobloxUser(username, retries - 1);
    }
    
    console.error('Error verifying Roblox user:', error.message);
    return {
      valid: false,
      error: `Error connecting to Roblox: ${error.message}`
    };
  }
}

/**
 * Get Roblox user biography
 * @param {number} userId - Roblox user ID
 * @returns {Promise<Object>} User biography
 */
async function getRobloxUserBio(userId) {
  try {
    const response = await axios.get(
      `${ROBLOX_BASE_URL}/users/${userId}`,
      { timeout: 5000 }
    );

    return {
      success: true,
      bio: response.data.description || '',
      userId: response.data.id
    };
  } catch (error) {
    console.error('Error getting Roblox bio:', error.message);
    return {
      success: false,
      bio: '',
      error: error.message
    };
  }
}

/**
 * Get Roblox user profile information
 * @param {number} userId - Roblox user ID
 * @returns {Promise<Object>} Profile information
 */
async function getRobloxUserProfile(userId) {
  try {
    const response = await axios.get(
      `${ROBLOX_BASE_URL}/users/${userId}`,
      { timeout: 5000 }
    );

    const accountAge = getRobloxAccountAge(response.data.created);

    return {
      success: true,
      data: {
        id: response.data.id,
        username: response.data.username,
        displayName: response.data.displayName,
        description: response.data.description,
        created: response.data.created,
        accountAgeDays: accountAge,
        isBanned: response.data.isBanned
      }
    };
  } catch (error) {
    console.error('Error getting Roblox profile:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Verify if a user is a member of a group
 * @param {number} userId - Roblox user ID
 * @param {number} groupId - Group ID
 * @returns {Promise<Object>} Group information
 */
async function verifyRobloxGroupMembership(userId, groupId) {
  try {
    const response = await axios.get(
      `${ROBLOX_GROUPS_URL}/users/${userId}/groups/roles`,
      { timeout: 5000 }
    );

    const groupData = response.data.data.find(g => g.group.id === groupId);

    if (groupData) {
      return {
        isMember: true,
        groupId: groupData.group.id,
        groupName: groupData.group.name,
        role: groupData.role.name,
        roleId: groupData.role.id,
        rank: groupData.role.rank
      };
    }

    return {
      isMember: false,
      groupId: groupId
    };
  } catch (error) {
    console.error('Error verifying Roblox group:', error.message);
    return {
      isMember: false,
      error: error.message
    };
  }
}

/**
 * Get all groups for a user
 * @param {number} userId - Roblox user ID
 * @returns {Promise<Array>} List of groups
 */
async function getRobloxUserGroups(userId) {
  try {
    const response = await axios.get(
      `${ROBLOX_GROUPS_URL}/users/${userId}/groups/roles`,
      { timeout: 5000 }
    );

    return {
      success: true,
      groups: response.data.data.map(g => ({
        groupId: g.group.id,
        groupName: g.group.name,
        role: g.role.name,
        roleId: g.role.id,
        rank: g.role.rank
      }))
    };
  } catch (error) {
    console.error('Error getting Roblox groups:', error.message);
    return {
      success: false,
      groups: [],
      error: error.message
    };
  }
}

/**
 * Get group rank for a specific group
 * @param {number} userId - Roblox user ID
 * @param {number} groupId - Group ID
 * @returns {Promise<number>} User rank (0 if not a member)
 */
async function getRobloxGroupRank(userId, groupId) {
  try {
    const response = await axios.get(
      `${ROBLOX_GROUPS_URL}/users/${userId}/groups/roles`,
      { timeout: 5000 }
    );

    const group = response.data.data.find(g => g.group.id === groupId);
    
    if (group) {
      return {
        success: true,
        rank: group.role.rank,
        roleName: group.role.name
      };
    }

    return {
      success: true,
      rank: 0,
      roleName: null
    };
  } catch (error) {
    console.error('Error getting Roblox rank:', error.message);
    return {
      success: false,
      rank: 0,
      error: error.message
    };
  }
}

/**
 * Get group information
 * @param {number} groupId - Group ID
 * @returns {Promise<Object>} Group information
 */
async function getRobloxGroupInfo(groupId) {
  try {
    const response = await axios.get(
      `${ROBLOX_GROUPS_URL}/groups/${groupId}`,
      { timeout: 5000 }
    );

    return {
      success: true,
      groupId: response.data.id,
      name: response.data.name,
      description: response.data.description,
      owner: response.data.owner,
      memberCount: response.data.memberCount,
      created: response.data.created,
      updated: response.data.updated
    };
  } catch (error) {
    console.error('Error getting Roblox group info:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Complete validation of Roblox user
 * Verifies: existence, bans, groups, etc.
 * @param {string} username - Username
 * @param {number} groupId - Required group ID (optional)
 * @returns {Promise<Object>} Validation result
 */
async function validateRobloxUser(username, groupId = null) {
  try {
    // Step 1: Verify user exists
    const userCheck = await verifyRobloxUser(username);
    
    if (!userCheck.valid) {
      return {
        valid: false,
        error: userCheck.error
      };
    }

    const userId = userCheck.userId;

    // Step 2: Get profile
    const profile = await getRobloxUserProfile(userId);
    
    if (!profile.success) {
      return {
        valid: false,
        error: 'Could not retrieve profile'
      };
    }

    if (profile.data.isBanned) {
      return {
        valid: false,
        error: 'User is banned on Roblox'
      };
    }

    // Step 3: Verify group (optional)
    if (groupId) {
      const groupCheck = await verifyRobloxGroupMembership(userId, groupId);
      
      if (!groupCheck.isMember) {
        return {
          valid: false,
          error: `User is not a member of the required group`,
          userId,
          username: userCheck.username,
          displayName: userCheck.displayName
        };
      }

      return {
        valid: true,
        userId,
        username: userCheck.username,
        displayName: userCheck.displayName,
        profile: profile.data,
        groupInfo: {
          isMember: true,
          groupName: groupCheck.groupName,
          role: groupCheck.role,
          rank: groupCheck.rank
        }
      };
    }

    return {
      valid: true,
      userId,
      username: userCheck.username,
      displayName: userCheck.displayName,
      profile: profile.data
    };
  } catch (error) {
    console.error('Error in complete Roblox validation:', error.message);
    return {
      valid: false,
      error: `Validation error: ${error.message}`
    };
  }
}

module.exports = {
  getRobloxAccountAge,
  verifyRobloxUser,
  getRobloxUserBio,
  getRobloxUserProfile,
  verifyRobloxGroupMembership,
  getRobloxUserGroups,
  getRobloxGroupRank,
  getRobloxGroupInfo,
  validateRobloxUser
};

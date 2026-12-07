const express = require('express');
const path = require('path');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
require('dotenv').config();
const Verification = require('../database/models/Verification');
const User = require('../database/models/User');
const GuildConfig = require('../database/models/GuildConfig');
const { logVerification } = require('../utils/logManager');
const { verifyRobloxUser, getRobloxUserBio, getRobloxUserProfile, getRobloxAccountAge } = require('../utils/robloxAPI');

let discordClient = null;

const app = express();
const PORT = process.env.PORT || process.env.WEB_PORT || 3001;

console.log(`\n🌐 ========================================`);
console.log(`🌐 Initializing verification server`);
console.log(`🌐 PORT: ${PORT}`);
console.log(`🌐 NODE_ENV: ${process.env.NODE_ENV || 'development'}`);
console.log(`🌐 ========================================\n`);

// ✅ RATE LIMITING: Protection against brute force
const validateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Max 5 attempts per IP
  message: '❌ Too many attempts. Wait 15 minutes before trying again.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

console.log(`📁 Static files path: ${path.join(__dirname, 'public')}`);

// Error handler for static files
app.use((err, req, res, next) => {
  if (err) {
    console.error('❌ Static file error:', err.message);
  }
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date(), port: PORT });
});

// Routes
app.get('/', (req, res) => {
  console.log('✅ Verification server is active');
  res.send('Verification server active');
});

/**
 * Generate unique verification code
 * GET /api/verify/generate/:discordId
 */
app.get('/api/verify/generate/:discordId', async (req, res) => {
  try {
    const { discordId } = req.params;
    
    // Check MongoDB connection
    if (mongoose.connection.readyState !== 1) {
      console.warn('⚠️ MongoDB not connected for /api/verify/generate');
      return res.status(503).json({
        success: false,
        error: 'Verification service temporarily unavailable. Try again in a moment.'
      });
    }
    
    // ✅ Generate code: LETTERS ONLY (avoid Roblox censorship)
    // Format: 6-8 uppercase letters that won't trigger Roblox filter
    // Example: ABCDEF or XYZABC
    // Using only consonants to avoid potential word patterns
    const consonants = 'BCDFGHJKLMNPQRSTVWXYZ';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += consonants.charAt(Math.floor(Math.random() * consonants.length));
    }
    
    // Save to MongoDB with 15 minute expiration
    const verification = new Verification({
      code,
      discordId,
      discordUsername: req.query.username || 'Unknown',
      guildId: req.query.guildId,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000)
    });
    
    await verification.save();

    // Verification URL - include both code and userId for validation
    const verifyUrl = `${process.env.WEB_URL || 'http://localhost:3000'}/verify?code=${code}&userId=${discordId}`;

    res.json({
      success: true,
      code,
      url: verifyUrl,
      expiresIn: '15 minutes'
    });
  } catch (error) {
    console.error('Error generating code:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Verification page
 * GET /verify?code=CODE
 */
app.get('/verify', async (req, res) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.status(400).send('Verification code not provided');
    }

    const verification = await Verification.findOne({ code });

    if (!verification) {
      return res.status(404).send('Invalid or expired verification code');
    }

    if (verification.expiresAt < new Date()) {
      await Verification.deleteOne({ code });
      return res.status(401).send('Verification code expired');
    }

    // Serve verification page
    res.sendFile(path.join(__dirname, 'public', 'verify.html'));
  } catch (error) {
    console.error('Error in /verify:', error);
    res.status(500).send('Verification error');
  }
});

/**
 * API: Validate Roblox account
 * POST /api/verify/validate
 */
app.post('/api/verify/validate', validateLimiter, async (req, res) => {
  try {
    // Check MongoDB connection
    if (mongoose.connection.readyState !== 1) {
      console.warn('⚠️ MongoDB not connected for /api/verify/validate');
      return res.status(503).json({
        success: false,
        error: 'Verification service temporarily unavailable. Try again in a moment.'
      });
    }

    const { code, robloxUsername } = req.body;

    if (!code || !robloxUsername) {
      return res.status(400).json({
        success: false,
        error: 'Please enter your Roblox username'
      });
    }

    // ✅ BASIC VALIDATION: Check username format
    if (robloxUsername.length < 3 || robloxUsername.length > 20) {
      return res.status(400).json({
        success: false,
        error: 'Username must be between 3 and 20 characters'
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(robloxUsername)) {
      return res.status(400).json({
        success: false,
        error: 'Username contains invalid characters. Only letters, numbers, hyphens and underscores.'
      });
    }

    const verification = await Verification.findOne({ code });

    if (!verification) {
      return res.status(404).json({
        success: false,
        error: 'Invalid or expired code'
      });
    }

    if (verification.expiresAt < new Date()) {
      await Verification.deleteOne({ code });
      return res.status(401).json({
        success: false,
        error: 'Code expired'
      });
    }

    // ✅ PREVENT REUSE: If code was already used, reject it
    if (verification.verified) {
      return res.status(403).json({
        success: false,
        error: 'This verification code has already been used. Request a new one.'
      });
    }

    // ✅ ROBLOX VALIDATION: Verify user exists on Roblox
    console.log(`🔍 Verifying Roblox user: ${robloxUsername}`);
    const robloxUserData = await verifyRobloxUser(robloxUsername);
    
    if (!robloxUserData.valid) {
      console.log(`❌ User not found: ${robloxUsername}`);
      return res.status(404).json({
        success: false,
        error: `❌ Roblox user "${robloxUsername}" not found. Check that you spelled it correctly.`
      });
    }

    const robloxId = robloxUserData.userId;
    console.log(`✅ User found: ${robloxUsername} (ID: ${robloxId})`);

    // ✅ CODE VALIDATION IN BIO: Verify code is in biography
    console.log(`🔐 Verifying code in biography...`);
    const bioData = await getRobloxUserBio(robloxId);
    
    if (!bioData.success) {
      console.log(`⚠️ Could not retrieve biography`);
      return res.status(500).json({
        success: false,
        error: 'Could not verify your Roblox profile. Try again.'
      });
    }

    // Search for code in biography (case-insensitive)
    if (!bioData.bio || !bioData.bio.toUpperCase().includes(code.toUpperCase())) {
      console.log(`❌ Code not found in bio of ${robloxUsername}`);
      return res.status(403).json({
        success: false,
        error: `❌ Code \`${code}\` is not in your Roblox biography.\n\n**Instructions:**\n1. Go to https://www.roblox.com/users/${robloxId}/profile\n2. Edit your biography\n3. Add the code: \`${code}\`\n4. Try again`
      });
    }

    console.log(`✅ Code validated in bio of ${robloxUsername}`);

    // ✅ ACCOUNT AGE VALIDATION: Check if account is old enough
    console.log(`📅 Checking account age...`);
    const profileData = await getRobloxUserProfile(robloxId);
    
    if (!profileData.success) {
      console.log(`⚠️ Could not retrieve profile data`);
      return res.status(500).json({
        success: false,
        error: 'Could not verify your Roblox profile. Try again.'
      });
    }

    const minAccountAgeDays = parseInt(process.env.ROBLOX_MIN_ACCOUNT_AGE_DAYS) || 75;
    const accountAgeDays = profileData.data.accountAgeDays;

    console.log(`📅 Account age: ${accountAgeDays} days (minimum required: ${minAccountAgeDays} days)`);

    if (accountAgeDays < minAccountAgeDays) {
      const daysRemaining = minAccountAgeDays - accountAgeDays;
      console.log(`❌ Account too new: ${robloxUsername} (${accountAgeDays} days old)`);
      return res.status(403).json({
        success: false,
        error: `❌ Your Roblox account is too new.\n\n**Account age:** ${accountAgeDays} days\n**Minimum required:** ${minAccountAgeDays} days\n**Please wait:** ${daysRemaining} more days to verify.`
      });
    }

    console.log(`✅ Account age validated: ${robloxUsername} (${accountAgeDays} days old)`);

    // ✅ ANTI-MULTICHAT: Verify Roblox account is not already linked by another user IN THIS SERVER
    const existingUser = await User.findOne({
      linkedAccount: new RegExp(`^${robloxUsername}$`, 'i'),
      guildId: verification.guildId,
      status: 'verified'
    });

    if (existingUser && existingUser.discordId !== verification.discordId) {
      console.log(`❌ Multichat attempt: ${robloxUsername} already linked to ${existingUser.discordUsername}`);
      return res.status(403).json({
        success: false,
        error: `❌ The Roblox account \`${robloxUsername}\` is already linked to another Discord user on this server.`
      });
    }

    // ✅ INVALIDATE CODE: Mark as used immediately
    verification.verified = true;
    verification.robloxUsername = robloxUsername;
    verification.verifiedAt = new Date();
    verification.usedAt = new Date();
    await verification.save();

    // Save verified user
    let user = await User.findOne({ 
      discordId: verification.discordId, 
      guildId: verification.guildId 
    });

    if (!user) {
      user = new User({
        discordId: verification.discordId,
        discordUsername: verification.discordUsername,
        linkedAccount: robloxUsername,
        guildId: verification.guildId,
        status: 'verified'
      });
    } else {
      user.linkedAccount = robloxUsername;
      user.status = 'verified';
      user.lastUpdated = new Date();
    }

    await user.save();

    // ✅ ROLE ASSIGNMENT: Get configuration and assign verification role
    const guildConfig = await GuildConfig.findOne({ guildId: verification.guildId });
    
    if (guildConfig && guildConfig.verificationRoleId) {
      const clientToUse = global.discordClient || discordClient;
      
      if (clientToUse) {
        try {
          const guild = clientToUse.guilds.cache.get(verification.guildId);
          if (guild) {
            const member = await guild.members.fetch(verification.discordId).catch(() => null);
            const role = guild.roles.cache.get(guildConfig.verificationRoleId);
            
            if (member && role) {
              if (!member.roles.cache.has(guildConfig.verificationRoleId)) {
                await member.roles.add(role);
                console.log(`✅ Role "${role.name}" assigned to ${verification.discordUsername}`);
              } else {
                console.log(`ℹ️ ${verification.discordUsername} already had role "${role.name}"`);
              }

              // ✅ APPLY NICKNAME: Generate and set based on configuration
              if (guildConfig.nicknameOption && guildConfig.nicknameOption !== 'disabled') {
                try {
                  const { generateNickname } = require('../utils/nicknameFormatter');
                  
                  // Get Roblox display name if available
                  let robloxDisplayName = robloxUsername;
                  if (robloxUserData.displayName) {
                    robloxDisplayName = robloxUserData.displayName;
                  }
                  
                  // Get Discord global name if available
                  let discordGlobalName = verification.discordUsername;
                  try {
                    const discordUser = await member.client.users.fetch(verification.discordId);
                    if (discordUser.globalName) {
                      discordGlobalName = discordUser.globalName;
                    }
                  } catch (e) {
                    // Use fallback if can't fetch
                  }
                  
                  const newNickname = generateNickname(
                    guildConfig.nicknameOption,
                    verification.discordUsername,
                    robloxUsername,
                    robloxDisplayName,
                    discordGlobalName
                  );
                  
                  await member.setNickname(newNickname);
                  console.log(`✅ Nickname set to "${newNickname}" for ${verification.discordUsername}`);
                  
                  user.protectedNickname = newNickname;
                  user.nicknameProtected = guildConfig.nicknameProtectionEnabled;
                  
                  console.log(`🔒 Nickname protected: ${guildConfig.nicknameProtectionEnabled ? 'YES' : 'NO'}`);
                } catch (nicknameError) {
                  console.warn(`⚠️ Could not set nickname: ${nicknameError.message}`);
                }
              }
            } else {
              console.warn(`⚠️ Could not assign role: member=${!!member}, role=${!!role}`);
            }
          }
        } catch (error) {
          console.error('❌ Error assigning role:', error.message);
        }
      } else {
        console.warn('⚠️ Discord client not available');
      }
    } else {
      console.warn('⚠️ GuildConfig without verificationRoleId');
    }

    // Register in logs
    await logVerification({
      guildId: verification.guildId,
      discordId: verification.discordId,
      discordUsername: verification.discordUsername,
      linkedAccount: robloxUsername,
      robloxId: robloxId
    }, global.discordClient);

    res.json({
      success: true,
      message: 'Verification completed',
      discordId: verification.discordId,
      robloxUsername: robloxUsername
    });
  } catch (error) {
    console.error('Error in /api/verify/validate:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * API: Get verification status
 * GET /api/verify/status/:code
 */
app.get('/api/verify/status/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const verification = await Verification.findOne({ code });

    if (!verification) {
      return res.status(404).json({
        success: false,
        error: 'Code not found'
      });
    }

    res.json({
      success: true,
      verified: verification.verified,
      robloxUsername: verification.robloxUsername || null,
      expiresAt: verification.expiresAt
    });
  } catch (error) {
    console.error('Error in /api/verify/status:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * API: Lookup Roblox user ID by username
 * GET /api/roblox/lookup/:username
 */
app.get('/api/roblox/lookup/:username', async (req, res) => {
  try {
    const { username } = req.params;

    if (!username || username.length < 3 || username.length > 20) {
      return res.json({
        success: false,
        error: 'Invalid username'
      });
    }

    // Use the existing Roblox API utility
    const robloxUserData = await verifyRobloxUser(username);

    if (!robloxUserData.valid) {
      return res.json({
        success: false,
        error: `User not found: ${username}`
      });
    }

    res.json({
      success: true,
      userId: robloxUserData.userId,
      username: robloxUserData.username,
      displayName: robloxUserData.displayName
    });
  } catch (error) {
    console.error('Error in /api/roblox/lookup:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * API: Check if code is in Roblox bio
 * POST /api/verify/check-bio
 */
app.post('/api/verify/check-bio', async (req, res) => {
  try {
    const { code, robloxUsername } = req.body;

    if (!code || !robloxUsername) {
      return res.status(400).json({
        success: false,
        error: 'Missing code or username'
      });
    }

    // ✅ BASIC VALIDATION: Check username format
    if (robloxUsername.length < 3 || robloxUsername.length > 20) {
      return res.status(400).json({
        success: false,
        error: 'Invalid username length'
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(robloxUsername)) {
      return res.status(400).json({
        success: false,
        error: 'Username contains invalid characters'
      });
    }

    // ✅ ROBLOX VALIDATION: Verify user exists on Roblox
    console.log(`🔍 Auto-checking Roblox user: ${robloxUsername}`);
    const robloxUserData = await verifyRobloxUser(robloxUsername);
    
    if (!robloxUserData.valid) {
      console.log(`❌ User not found: ${robloxUsername}`);
      return res.json({
        success: false,
        codeInBio: false,
        error: `Roblox user "${robloxUsername}" not found`
      });
    }

    const robloxId = robloxUserData.userId;
    console.log(`✅ User found: ${robloxUsername} (ID: ${robloxId})`);

    // ✅ CODE VALIDATION IN BIO: Check if code is in biography
    console.log(`🔐 Auto-checking code in biography...`);
    const bioData = await getRobloxUserBio(robloxId);
    
    if (!bioData.success) {
      console.log(`⚠️ Could not retrieve biography`);
      return res.json({
        success: false,
        codeInBio: false,
        error: 'Could not retrieve biography'
      });
    }

    // Search for code in biography (case-insensitive)
    const codeInBio = bioData.bio && bioData.bio.toUpperCase().includes(code.toUpperCase());
    
    if (codeInBio) {
      console.log(`✅ Code found in bio of ${robloxUsername}`);
      return res.json({
        success: true,
        codeInBio: true,
        robloxUsername: robloxUsername
      });
    } else {
      console.log(`⏳ Code not yet in bio of ${robloxUsername}, waiting...`);
      return res.json({
        success: true,
        codeInBio: false,
        currentBio: bioData.bio || '(empty)'
      });
    }
  } catch (error) {
    console.error('Error in /api/verify/check-bio:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Start server (but don't listen yet - parent app will manage ports)
function createApp() {
  return app;
}

module.exports = { 
  app,
  createApp,
  setDiscordClient: (client) => {
    discordClient = client;
  }
};

// Global error handler - MUST be last
app.use((err, req, res, next) => {
  console.error('❌ Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: err.message
  });
});

// 404 handler
app.use((req, res) => {
  console.warn(`⚠️ 404 Not Found: ${req.method} ${req.path}`);
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

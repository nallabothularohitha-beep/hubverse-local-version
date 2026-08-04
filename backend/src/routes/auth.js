const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('crypto');
const { dbGet, dbRun } = require('../db');
const { JWT_SECRET, authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role, college, year, branch, phone } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = email.toLowerCase();
    const existingUser = await dbGet('SELECT * FROM users WHERE email = ?', [cleanEmail]);
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const uid = 'usr_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
    const passwordHash = await bcrypt.hash(password, 10);
    const userRole = (cleanEmail === 'mrpk@ieee.org') ? 'master' : (['24071a05b9@vnrvjiet.in', 'manikanthpanuganti@gmail.com'].includes(cleanEmail) ? 'admin' : (role || 'USER'));

    await dbRun(`
      INSERT INTO users (uid, email, password_hash, name, role, college, year, branch, phone)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [uid, cleanEmail, passwordHash, name || cleanEmail.split('@')[0], userRole, college || '', year || '', branch || '', phone || '']);

    const user = { uid, email: cleanEmail, name: name || cleanEmail.split('@')[0], role: userRole };
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error registering user' });
  }
});

// Google OAuth Sign-in / Register
router.post('/google', async (req, res) => {
  try {
    const { email, name, avatar_url } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const cleanEmail = email.toLowerCase();
    let userRow = await dbGet('SELECT * FROM users WHERE email = ?', [cleanEmail]);
    if (!userRow) {
      const uid = 'usr_g_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      const role = (cleanEmail === 'mrpk@ieee.org') ? 'master' : (['24071a05b9@vnrvjiet.in', 'manikanthpanuganti@gmail.com'].includes(cleanEmail) ? 'admin' : 'USER');
      await dbRun(`
        INSERT INTO users (uid, email, name, role, avatar_url)
        VALUES (?, ?, ?, ?, ?)
      `, [uid, cleanEmail, name || cleanEmail.split('@')[0], role, avatar_url || '']);
      userRow = await dbGet('SELECT * FROM users WHERE uid = ?', [uid]);
    }

    if (userRow.banned) {
      return res.status(403).json({ error: 'Account is suspended' });
    }

    const { password_hash, ...user } = userRow;
    const token = jwt.sign({ uid: user.uid, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ user, token });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ error: 'Server error processing Google sign-in' });
  }
});

// Login existing user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const userRow = await dbGet('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
    if (!userRow) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (userRow.banned) {
      return res.status(403).json({ error: 'Account is suspended' });
    }

    const isValid = await bcrypt.compare(password, userRow.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = {
      uid: userRow.uid,
      email: userRow.email,
      name: userRow.name,
      role: userRow.role,
      college: userRow.college,
      year: userRow.year,
      branch: userRow.branch,
      phone: userRow.phone,
      avatar_url: userRow.avatar_url,
      bio: userRow.bio,
      skills: userRow.skills,
      interests: userRow.interests
    };

    const token = jwt.sign({ uid: user.uid, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ user, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error logging in' });
  }
});

// Get current logged-in user profile
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const userRow = await dbGet('SELECT * FROM users WHERE uid = ?', [req.user.uid]);
    if (!userRow) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { password_hash, ...user } = userRow;
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching user profile' });
  }
});

// Update user profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { 
      name, college, institute, year, branch, phone, avatar_url, bio, 
      skills, interests, roll_no, job_title, company, state, address, pincode, linkedin, instagram, 
      setup_completed, terms_version, agreed_to_terms_at 
    } = req.body;

    const finalCollege = college || institute || null;
    const skillsStr = (typeof skills === 'object' && skills !== null) ? JSON.stringify(skills) : (skills || null);
    const interestsStr = (typeof interests === 'object' && interests !== null) ? JSON.stringify(interests) : (interests || null);
    const isCompleted = setup_completed ? 1 : null;
    const termsVer = terms_version !== undefined ? terms_version : null;

    await dbRun(`
      UPDATE users 
      SET name = COALESCE(?, name),
          college = COALESCE(?, college),
          year = COALESCE(?, year),
          branch = COALESCE(?, branch),
          phone = COALESCE(?, phone),
          avatar_url = COALESCE(?, avatar_url),
          bio = COALESCE(?, bio),
          skills = COALESCE(?, skills),
          interests = COALESCE(?, interests),
          roll_no = COALESCE(?, roll_no),
          job_title = COALESCE(?, job_title),
          company = COALESCE(?, company),
          state = COALESCE(?, state),
          address = COALESCE(?, address),
          pincode = COALESCE(?, pincode),
          linkedin = COALESCE(?, linkedin),
          instagram = COALESCE(?, instagram),
          setup_completed = COALESCE(?, setup_completed),
          terms_version = COALESCE(?, terms_version),
          agreed_to_terms_at = COALESCE(?, agreed_to_terms_at),
          updated_at = CURRENT_TIMESTAMP
      WHERE uid = ?
    `, [
      name, finalCollege, year, branch, phone, avatar_url, bio, 
      skillsStr, interestsStr, roll_no, job_title, company, state, 
      address, pincode, linkedin, instagram, isCompleted, termsVer, agreed_to_terms_at, req.user.uid
    ]);

    const updatedUser = await dbGet('SELECT * FROM users WHERE uid = ?', [req.user.uid]);
    const { password_hash, ...user } = updatedUser;
    res.json(user);
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Server error updating profile' });
  }
});

module.exports = router;

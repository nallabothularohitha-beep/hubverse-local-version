const bcrypt = require('bcryptjs');
const { dbRun, dbGet } = require('./db');

async function seed() {
  console.log('🌱 Seeding Hubverse SQLite Database...');

  // Wait a moment for tables to be initialized
  await new Promise((r) => setTimeout(r, 1000));

  try {
    // 1. Seed SuperAdmin User
    const adminEmail = 'mrpk@ieee.org';
    const existingAdmin = await dbGet('SELECT * FROM users WHERE email = ?', [adminEmail]);

    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash('admin123', 10);
      await dbRun(`
        INSERT INTO users (uid, email, password_hash, name, role, college, year, branch, phone)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        'usr_master_superadmin',
        adminEmail,
        passwordHash,
        'Master Administrator',
        'master',
        'IEEE Central Hub',
        'Final Year',
        'Computer Science',
        '+919876543210'
      ]);
      console.log('✅ Superadmin created (Email: mrpk@ieee.org | Password: admin123)');
    } else {
      console.log('ℹ️ Superadmin user already exists.');
    }

    // 2. Seed Default Test Events if empty
    const eventCount = await dbGet('SELECT COUNT(*) as count FROM events');
    if (eventCount.count === 0) {
      const sampleEvents = [
        {
          id: 'evt_techfest_2026',
          title: 'Hubverse Tech Summit 2026',
          description: 'The premier national student technology and innovation summit featuring hackathons, keynote speakers, and workshops.',
          category: 'Hackathon',
          type: 'event',
          venue: 'Main Auditorium & Innovation Lab',
          date: '2026-09-15',
          start_timestamp: Date.now() + 864000000,
          ticket_price: 0,
          host_uid: 'usr_master_superadmin',
          host_name: 'IEEE Hubverse Team',
          banner_url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200'
        },
        {
          id: 'evt_ai_workshop',
          title: 'Generative AI & Agentic Systems Workshop',
          description: 'Hands-on bootcamp on building autonomous AI agents, LLM tool-calling, and modern web application development.',
          category: 'Workshop',
          type: 'event',
          venue: 'Online / Zoom Suite',
          date: '2026-08-25',
          start_timestamp: Date.now() + 432000000,
          ticket_price: 199,
          host_uid: 'usr_master_superadmin',
          host_name: 'IEEE Hubverse Team',
          banner_url: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200'
        }
      ];

      for (const evt of sampleEvents) {
        await dbRun(`
          INSERT INTO events (id, title, description, category, type, venue, date, start_timestamp, ticket_price, host_uid, host_name, banner_url)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          evt.id, evt.title, evt.description, evt.category, evt.type, evt.venue, evt.date,
          evt.start_timestamp, evt.ticket_price, evt.host_uid, evt.host_name, evt.banner_url
        ]);
      }
      console.log('✅ Sample events seeded.');
    }

    // 3. Seed Sample Institutes
    const instCount = await dbGet('SELECT COUNT(*) as count FROM institutes');
    if (instCount.count === 0) {
      const institutes = [
        { id: 'inst_1', name: 'Indian Institute of Technology (IIT) Hyderabad', code: 'IITH', city: 'Hyderabad', state: 'Telangana' },
        { id: 'inst_2', name: 'VNR Vignana Jyothi Institute of Engineering & Tech', code: 'VNRVJIET', city: 'Hyderabad', state: 'Telangana' },
        { id: 'inst_3', name: 'National Institute of Technology (NIT) Warangal', code: 'NITW', city: 'Warangal', state: 'Telangana' }
      ];

      for (const inst of institutes) {
        await dbRun(`
          INSERT INTO institutes (id, name, code, city, state) VALUES (?, ?, ?, ?, ?)
        `, [inst.id, inst.name, inst.code, inst.city, inst.state]);
      }
      console.log('✅ Sample institutes seeded.');
    }

    console.log('🎉 Seeding completed successfully!');
  } catch (err) {
    console.error('❌ Seeding error:', err);
  }
}

seed();

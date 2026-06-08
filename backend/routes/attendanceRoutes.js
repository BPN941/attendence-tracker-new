const express = require('express');
const router = express.Router();
const { client } = require('../db');

// Add a new subject
router.post('/subjects', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Subject name is required' });

  try {
    const result = await client.execute({
      sql: 'INSERT INTO subjects (name) VALUES (?)',
      args: [name.trim()],
    });
    
    const insertId = String(result.lastInsertRowid);
    res.status(201).json({ message: 'Subject added', id: insertId });
  } catch (err) {
    console.error('Error adding subject:', err);
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'Subject name already exists' });
    }
    res.status(500).json({ error: 'Could not add subject' });
  }
});

// Get all subjects
router.get('/subjects', async (req, res) => {
  try {
    const result = await client.execute('SELECT * FROM subjects ORDER BY name ASC');
    
    // Map rows to match frontend expectations (id -> _id)
    const subjects = result.rows.map(row => ({
      _id: String(row.id),
      name: row.name,
      total_classes: Number(row.total_classes),
      attended_classes: Number(row.attended_classes)
    }));
    
    console.log("Subjects fetched from DB:", subjects);
    res.json(subjects);
  } catch (err) {
    console.error('Error fetching subjects:', err);
    res.status(500).json({ error: 'Failed to get subjects' });
  }
});

// Mark attendance
router.post('/attendance', async (req, res) => {
  const { subject_id, date, status } = req.body;

  const subId = parseInt(subject_id, 10);
  if (isNaN(subId)) {
    return res.status(400).json({ error: 'Invalid or missing subject_id' });
  }

  if (!date) {
    return res.status(400).json({ error: 'Missing date field' });
  }

  if (status !== 'present' && status !== 'absent') {
    return res.status(400).json({ error: 'Invalid status. Must be present or absent' });
  }

  // Use a transaction to mark attendance and update the subject class counts atomically
  const tx = await client.transaction('write');
  try {
    // Check if subject exists
    const subjectCheck = await tx.execute({
      sql: 'SELECT id FROM subjects WHERE id = ?',
      args: [subId]
    });

    if (subjectCheck.rows.length === 0) {
      await tx.rollback();
      return res.status(404).json({ error: 'Subject not found' });
    }

    // Insert attendance record
    const attResult = await tx.execute({
      sql: 'INSERT INTO attendance (subject_id, date, status) VALUES (?, ?, ?)',
      args: [subId, date, status]
    });

    // Update class statistics
    if (status === 'present') {
      await tx.execute({
        sql: 'UPDATE subjects SET total_classes = total_classes + 1, attended_classes = attended_classes + 1 WHERE id = ?',
        args: [subId]
      });
    } else {
      await tx.execute({
        sql: 'UPDATE subjects SET total_classes = total_classes + 1 WHERE id = ?',
        args: [subId]
      });
    }

    await tx.commit();
    res.status(201).json({ message: 'Attendance marked', id: String(attResult.lastInsertRowid) });
  } catch (err) {
    console.error('Error marking attendance, rolling back:', err);
    await tx.rollback();
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
});

// Get attendance percentage
router.get('/attendance-percentage/:subjectId', async (req, res) => {
  const subId = parseInt(req.params.subjectId, 10);
  if (isNaN(subId)) {
    return res.status(400).json({ error: 'Invalid subjectId' });
  }

  try {
    const result = await client.execute({
      sql: 'SELECT total_classes, attended_classes FROM subjects WHERE id = ?',
      args: [subId]
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    const subject = result.rows[0];
    const total = Number(subject.total_classes);
    const attended = Number(subject.attended_classes);

    const percentage = total === 0 ? 0 : Math.round((attended / total) * 100);
    res.json({ attendance_percentage: percentage });
  } catch (err) {
    console.error('Error fetching attendance percentage:', err);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
});

// Get attendance summary
router.get('/attendance-summary/:subjectId', async (req, res) => {
  const subId = parseInt(req.params.subjectId, 10);
  if (isNaN(subId)) {
    return res.status(400).json({ error: 'Invalid subjectId' });
  }

  try {
    // Check if subject exists
    const subjectCheck = await client.execute({
      sql: 'SELECT id FROM subjects WHERE id = ?',
      args: [subId]
    });

    if (subjectCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    // Get aggregated attendance counts in one query
    const result = await client.execute({
      sql: `
        SELECT 
          COUNT(*) as total_days, 
          SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_days 
        FROM attendance 
        WHERE subject_id = ?
      `,
      args: [subId]
    });

    const summary = result.rows[0];
    const total_days = Number(summary.total_days || 0);
    const present_days = Number(summary.present_days || 0);
    const absent_days = total_days - present_days;

    res.json({ total_days, present_days, absent_days });
  } catch (err) {
    console.error('Error fetching attendance summary:', err);
    res.status(500).json({ error: 'Failed to fetch attendance summary' });
  }
});

module.exports = router;
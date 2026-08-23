import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

const faculty = await sql(`SELECT id, "facultyId", name FROM faculty ORDER BY created_at LIMIT 3;`);
console.log('faculty:', JSON.stringify(faculty, null, 2));

const students = await sql(
  `SELECT id, enrollment, "className", division, semester FROM students ORDER BY enrollment;`
);
console.log('students:', JSON.stringify(students, null, 2));

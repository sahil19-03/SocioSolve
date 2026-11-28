const { Sequelize } = require('sequelize');
const pg = require('pg');
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const dbUrl = process.env.DATABASE_URL;
const isSupabase = dbUrl && dbUrl.includes('supabase');

if (!dbUrl) {
  console.error('❌ DATABASE_URL environment variable is not set!');
}

const sequelize = new Sequelize(dbUrl || 'postgres://localhost:5432/postgres', {
  dialect: 'postgres',
  dialectModule: pg,
  dialectOptions: (isProduction || isSupabase)
    ? { ssl: { require: true, rejectUnauthorized: false } }  // Supabase requires SSL
    : {},
  logging: false,
  pool: {
    max: isProduction ? 2 : 5,
    min: 0,
    acquire: 15000,
    idle: 10000
  }
});

const connectDB = async () => {
  if (!dbUrl) {
    throw new Error('DATABASE_URL environment variable is missing.');
  }
  await sequelize.authenticate();
  console.log(`✅ PostgreSQL connected (${isProduction ? 'Production' : 'Local'})`);
};

module.exports = { sequelize, connectDB };

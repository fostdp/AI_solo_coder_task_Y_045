const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'earth_sim.db');
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS geo_params (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    latitude REAL NOT NULL,
    season TEXT NOT NULL,
    day_length REAL NOT NULL,
    max_sun_angle REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS temp_curves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    geo_param_id INTEGER NOT NULL,
    hour INTEGER NOT NULL,
    temperature REAL NOT NULL,
    sun_angle REAL NOT NULL,
    FOREIGN KEY (geo_param_id) REFERENCES geo_params(id)
  );
`);

function saveGeoParam(latitude, season, dayLength, maxSunAngle) {
  const stmt = db.prepare(`
    INSERT INTO geo_params (latitude, season, day_length, max_sun_angle)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(latitude, season, dayLength, maxSunAngle);
  return result.lastInsertRowid;
}

function saveTempCurve(geoParamId, hour, temperature, sunAngle) {
  const stmt = db.prepare(`
    INSERT INTO temp_curves (geo_param_id, hour, temperature, sun_angle)
    VALUES (?, ?, ?, ?)
  `);
  return stmt.run(geoParamId, hour, temperature, sunAngle);
}

function getRecentGeoParams(limit = 10) {
  const stmt = db.prepare(`
    SELECT * FROM geo_params ORDER BY created_at DESC LIMIT ?
  `);
  return stmt.all(limit);
}

function getTempCurve(geoParamId) {
  const stmt = db.prepare(`
    SELECT * FROM temp_curves WHERE geo_param_id = ? ORDER BY hour
  `);
  return stmt.all(geoParamId);
}

module.exports = {
  saveGeoParam,
  saveTempCurve,
  getRecentGeoParams,
  getTempCurve,
  db
};

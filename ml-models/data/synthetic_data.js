// synthetic_data.js

function generateData(numRecords = 10) {
  let data = [];
  for (let i = 0; i < numRecords; i++) {
    data.push({
      cpu_usage: Math.floor(Math.random() * 100),
      memory_usage: Math.floor(Math.random() * 100),
      request_rate: Math.floor(Math.random() * 200),
      server_load: Math.floor(Math.random() * 100),
    });
  }
  return data;
}

module.exports = { generateData };

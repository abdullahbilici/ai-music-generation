const { randomUUID } = require("crypto");
const fs = require("fs");
const path = require("path");

const OUTPUT_ROOT = path.resolve(__dirname, "..", "..", "..", "output", "jobs");

function createJob() {
  const jobId = randomUUID().split("-")[0];
  const jobDir = path.join(OUTPUT_ROOT, jobId);
  fs.mkdirSync(jobDir, { recursive: true });
  return { jobId, jobDir };
}

function getJobDir(jobId) {
  return path.join(OUTPUT_ROOT, jobId);
}

module.exports = { createJob, getJobDir, OUTPUT_ROOT };

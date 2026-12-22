module.exports = {
  testEnvironment: "node",
  setupFiles: ["<rootDir>/tests/setup.js"],
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  maxWorkers: 1, // test files share one database, so run them one after another
  testTimeout: 20000,
};

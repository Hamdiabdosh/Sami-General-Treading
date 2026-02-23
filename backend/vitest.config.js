export default {
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    include: ["src/test/**/*.test.js"],
    testTimeout: 15000,
    pool: "forks",
    poolOptions: { forks: { maxForks: 1 } },
  },
};

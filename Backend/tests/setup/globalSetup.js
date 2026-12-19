/**
 * Starts one in-memory MongoDB for the whole test run.
 * Set MONGODB_URI_TEST to use an existing MongoDB server instead.
 */
module.exports = async function globalSetup() {
  if (process.env.MONGODB_URI_TEST) {
    process.env.TEST_MONGO_URI = process.env.MONGODB_URI_TEST;
    return;
  }
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const mongod = await MongoMemoryServer.create();
  globalThis.__MONGOD__ = mongod;
  process.env.TEST_MONGO_URI = mongod.getUri();
};

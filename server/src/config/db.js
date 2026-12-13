import mongoose from 'mongoose';

let connectionState = {
  connected: false,
  host: null,
  dbName: null,
  lastError: null,
};

export function getDbStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host || connectionState.host,
    dbName: mongoose.connection.name || connectionState.dbName,
    lastError: connectionState.lastError,
  };
}

export async function connectDB() {
  const uri = process.env.MONGO_URI?.trim();

  if (!uri) {
    throw new Error(
      'MONGO_URI is not set. Create server/.env from server/.env.example and paste your MongoDB Atlas connection string.'
    );
  }

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri, {
      maxPoolSize: 15,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    connectionState = {
      connected: true,
      host: conn.connection.host,
      dbName: conn.connection.name,
      lastError: null,
    };

    console.log(
      `[MongoDB] Connected to ${conn.connection.host}/${conn.connection.name}`
    );

    mongoose.connection.on('error', (err) => {
      connectionState.lastError = err.message;
      console.error('[MongoDB] Runtime connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      connectionState.connected = false;
      console.warn('[MongoDB] Disconnected.');
    });

    return conn;
  } catch (err) {
    connectionState.lastError = err.message;
    throw err;
  }
}

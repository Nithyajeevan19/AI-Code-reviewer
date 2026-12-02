import mongoose from "mongoose";

const connectDb = async (mongoURI) => {
  if (!mongoURI) {
    console.error("❌ DB Connection Error: MONGO_URI is missing in environment variables.");
    return false;
  }

  try {
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log("✅ MongoDB Connected");
    return true;
  } catch (error) {
    console.error("❌ DB Connection Error:", error.message);
    return false;
  }
};

export default connectDb;

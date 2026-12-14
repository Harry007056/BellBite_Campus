import { v2 as cloudinary } from "cloudinary";

const envConfig = cloudinary.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || envConfig.cloud_name,
  api_key: process.env.CLOUDINARY_API_KEY || envConfig.api_key,
  api_secret: process.env.CLOUDINARY_API_SECRET || envConfig.api_secret,
});

const configuredCloudinary = cloudinary.config();

console.log("Cloudinary environment check:", {
  cloudName: !!configuredCloudinary.cloud_name,
  apiKey: !!configuredCloudinary.api_key,
  apiSecret: !!configuredCloudinary.api_secret,
});

export default cloudinary;
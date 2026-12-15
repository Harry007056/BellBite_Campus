
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
  api_key: process.env.CLOUDINARY_API_KEY?.trim(),
  api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
  secure: true,
});

const config = cloudinary.config();

console.log("Cloudinary Configuration:", {
  cloudName: config.cloud_name,
  apiKeyPresent: !!config.api_key,
  apiSecretPresent: !!config.api_secret,
});

export default cloudinary;

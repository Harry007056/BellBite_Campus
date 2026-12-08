
import jwt from "jsonwebtoken";

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
      issuer: "bellbite-campus",
      audience: "bellbite-campus-users",
    }
  );
};

export default generateToken;

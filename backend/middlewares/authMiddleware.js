
import jwt from 'jsonwebtoken';

export const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET || process.env.secret_key;
    if (!secret) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error("JWT_SECRET environment variable is required in production");
        }
        return "dev_only_local_jwt_secret";
    }
    return secret;
};

export const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ message: "No token found", ok: false });
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: "No token provided", ok: false });
    }

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        req.user = { id: decoded.id, email: decoded.email, username: decoded.username };
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: "Token expired", ok: false });
        }
        return res.status(403).json({ message: "Invalid token", ok: false });
    }
};

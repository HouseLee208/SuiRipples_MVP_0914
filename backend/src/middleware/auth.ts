import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { dbManager } from '../config/database';

export interface AuthRequest extends Request {
  user?: any;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'No token, authorization denied'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;
    
    const db = dbManager.getDatabase();
    db.get(
      'SELECT * FROM users WHERE id = ? AND is_active = true',
      [decoded.id],
      (err, user) => {
        if (err) {
          return res.status(500).json({
            success: false,
            error: 'Database error'
          });
        }

        if (!user) {
          return res.status(401).json({
            success: false,
            error: 'Token is not valid'
          });
        }

        req.user = user;
        next();
      }
    );
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Token is not valid'
    });
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'User role not authorized for this route'
      });
    }

    next();
  };
};
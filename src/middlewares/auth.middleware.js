import jwt from 'jsonwebtoken';

import logger from "../config/winston";
import config from '../config/config';

/**
 * validateTokens
 * 
 * Checks if the request has valid access and refresh tokens set
 * if it does then adds a user object to the request.
 * 
 * Used for securing routes and should ideally be the first 
 * middleware applied to routes
 */
export const validateToken = async (req, res, next) => {

    try{

        /** Extract the bearer token */
        const token = req.headers['authorization'];
        console.table(token)
        if(!token){
            logger.log('error', 'Auth failure - missing access token');
            res.set("WWW-Authentication", 'Bearer, error="invalid_token", error_description="Missing access token"');
            return res.status(401).json({ message: 'Auth failure - missing access token' });
        }

        /** Verify the refresh token */
        if(!req.cookies.refreshToken){
            logger.log('error', 'Auth failure - missing refresh token');
            return res.status(401).json({ message: 'Auth failure - missing refresh token' });
        }

        const accessToken = token.split(' ')[1];
        const decodedToken = await jwt.verify(accessToken, config.auth.jwt.secret);
        
        req.user = {
            id: decodedToken.id,
            email: decodedToken.email,
            username: decodedToken.username,
            roles: decodedToken.roles,
            status: decodedToken.status
        }

        const decodedRefreshToken = jwt.verify(req.cookies.refreshToken, config.auth.refresh.secret);

        next();

    } catch (err) {
        
        logger.log('error', err.message);

        /** Check the error message */
        if(err.name === "TokenExpiredError"){
            res.set("WWW-Authentication", 'Bearer, error="invalid_token", error_description="Auth token expired"');
            return res.status(401).json({ message: 'Auth failure - Auth token expired' });
        }
        else if (err.name === "JsonWebTokenError"){
            res.set("WWW-Authentication", 'Bearer, error="invalid_token", error_description="Auth token malformed"');
            return res.status(401).json({ message: 'Auth failure - Auth token malformed' });
        } else {
            return res.status(500).json({ message: 'Internal Server Failure. Please try again later.'})
        }

    }

};

/**
 * validateRoles
 * 
 * Ensures that only users with the correct roles can access this resource
 */
export const validateRoles = (role) => {
    return (req, res, next) => {

        try{

            if(!req.user) return res.status(403).json({ message: 'Access denied'})

            if(req.user.roles === role){
                next()
            } else {
                logger.log("error", `Access denied`)
                return res.status(403).json({ message: "Access denied"})
            }

        } catch(error) {
            logger.log('error', error.message)
        }

    }
}
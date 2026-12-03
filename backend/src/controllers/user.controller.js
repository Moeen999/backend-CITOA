import { genToken } from "../middleware/auth.middleware.js";
import BlacklistedToken from "../models/blacklistedTokens.js";
import SessionModel from "../models/session.model.js";
import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const registerUser = async (req, res) => {
    try {
        const {name,email,password} = req.body;
        if(!name || !email || !password){
            return res.status(400).json({message:"All fields are required"});
        }

        const isUserAlreadyReg = await User.findOne({email});
        if(isUserAlreadyReg){
            return res.status(400).json({message:"User with this email is already registered"});
        }

        const saltValue = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, saltValue);

        const newUser = await User.create({
            name,
            email,
            password: hashedPassword
        });

        const refreshToken = jwt.sign({id:newUser._id}, process.env.JWT_SECRET, {expiresIn: '7d'});

        const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

        const session = await SessionModel.create({
            userId: newUser._id,
            ip: req.ip,
            refreshToken: refreshTokenHash,
            userAgent: req.headers['user-agent']
        });

        const accessToken = jwt.sign({id:newUser._id,sessionId: session._id}, process.env.JWT_SECRET, {expiresIn: '15m'});

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        await newUser.save();

        return res.status(201).json({
            accessToken,
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email
            },
            message:"User registered successfully"
        });

        // const newUser = new User({
        //     name,
        //     email,
        //     password: hashedPassword
        // });

        // const newUser = await User.create({
        //     name,
        //     email,
        //     password: hashedPassword
        // });

        // const token = genToken(newUser);

        // await newUser.save();
        // return res.status(201).json({
        //     token,
        //     user: {
        //         id: newUser._id,
        //         name: newUser.name,
        //         email: newUser.email
        //     },
        //     message:"User registered successfully"});

        // now we will proceed with the hybrid auth session based approach, where we will create a session for the user and store the refresh token in the session collection.



    } catch (error) {
        return res.status(500).json({message:"Internal server error"});
    }
}


const loginUser = async (req, res) => {
    try {
        const {email,password} = req.body;
        if(!email || !password){
            return res.status(400).json({message:"All fields are required"});
        }

        const user = await User.findOne({email});
        if(!user){
            return res.status(400).json({message:"Invalid email or password"});
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if(!isMatch){
            return res.status(400).json({message:"Invalid email or password"});
        }

        // here we will also proceed with the session based login controller logic

        const refreshToken = jwt.sign({id:user._id}, process.env.JWT_SECRET, {expiresIn: '7d'});

        const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

        const session = await SessionModel.create({
            userId: user._id,
            ip: req.ip,
            refreshToken: refreshTokenHash,
            userAgent: req.headers['user-agent']
        });

        const accessToken = jwt.sign({id:user._id,sessionId: session._id}, process.env.JWT_SECRET, {expiresIn: '15m'});

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        res.status(200).json({
            accessToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            },
            message:"User logged in successfully"
        });

        // const token = genToken(user);

        // return res.status(200).json({
        //     token,
        //     user: {
        //         id: user._id,
        //         name: user.name,
        //         email: user.email
        //     },
        //     message:"User logged in successfully"
        // });

    } catch (error) {
        return res.status(500).json({message:"Internal server error"});
    }
}

    const getUserProfile = async (req, res) => {
        try {


            // session based profile getting on the basis of the access token and session id

            const token = req.cookies.refreshToken;
            if(!token){
                return res.status(400).json({message:"Refresh token is required"});
            }

            const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decodedToken.id).select("-password");

            if(!user){
                return res.status(404).json({message:"User not found"});
            }

            const accessToken = jwt.sign({id:user._id}, process.env.JWT_SECRET, {expiresIn: '15m'});

            return res.status(200).json({
                accessToken,
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email
                },
                message:"User profile fetched successfully"
            });
            




            // on the basis of token 
            // const token = req.headers.authorization.split(" ")[1];

            // if(!token){
            //     return res.status(400).json({message:"Token is required"});
            // }

            // await BlacklistedToken.findOne({token}).then((blacklistedToken) => {
            //     if(blacklistedToken){
            //         return res.status(401).json({message:"Token is blacklisted"});
            //     }
            // });

            // const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
            // const userId = decodedToken.id;
            // const user = await User.findById(userId).select("-password");
            // return res.status(200).json({user});
        } catch (error) {
            return res.status(500).json({message:"Internal server error"});
        }
    }


    const logoutUser = async (req, res) => {
        try {

            // cookie clearance based session out

           const token = req.cookies.refreshToken;
            if(!token){
                return res.status(400).json({message:"Refresh token is required"});
            }

            const decodedToken = jwt.verify(token, process.env.JWT_SECRET);

            await SessionModel.findOneAndDelete({
                refreshToken:decodedToken.id,
            })

            res.clearCookie('refreshToken')
            res.status(200).json({message:"User logged out successfully"});

            // const token = req.headers.authorization.split(" ")[1];
            // if(!token){
            //     return res.status(400).json({message:"Token is required"});
            // }
            //  await BlacklistedToken.create({token});
            // return res.status(200).json({message:"User logged out successfully"});
        } catch (error) {
            return res.status(500).json({message:"Internal server error"});
        }
    }


export {registerUser, loginUser, getUserProfile, logoutUser};
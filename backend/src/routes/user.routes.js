import express from "express";
import { getUserProfile, loginUser, registerUser } from "../controllers/user.controller.js";

const userRouter = express.Router();


userRouter.post("/register", registerUser);
userRouter.post("/login", loginUser);
userRouter.get("/profile", getUserProfile);


export default userRouter;
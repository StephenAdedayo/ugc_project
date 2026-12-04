import express from 'express'
import { protect } from '../middlewares.ts/auth.js'
import { getAllProjects, getProjectById, getUserCredits, toggleProjectPublic } from '../controllers/userControllers.js'


const userRouter = express.Router()


userRouter.get("/credits", protect, getUserCredits)
userRouter.get("/projects", protect, getAllProjects)
userRouter.get("/projects/:projectId", protect, getProjectById)
userRouter.put("/publish/:projectId", protect, toggleProjectPublic)


export default userRouter

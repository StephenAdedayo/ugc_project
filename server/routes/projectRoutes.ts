import express from 'express'
import { protect } from '../middlewares.ts/auth.js'
import { createProject, createVideo, deleteProject, getAllPublishedProjects } from '../controllers/projectControllers.js'
import upload from '../lib/multer.js'


const projectRouter = express.Router()



projectRouter.post("/create", upload.array('images', 2), protect, createProject)
projectRouter.post("/video", protect, createVideo)
projectRouter.get("/published",  getAllPublishedProjects)
projectRouter.delete("/:projectId", protect, deleteProject)



export default projectRouter
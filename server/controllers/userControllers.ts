import { Request, Response } from "express";
import * as Sentry from "@sentry/node";
import { prisma } from "../lib/prisma.js";

// get user credits
export const getUserCredits = async (req: Request, res: Response) => {
  try {
    const { userId } = req.auth();

    if (!userId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    res.status(200).json({ success: true, credits: user?.credits });
  } catch (error: any) {
    Sentry.captureException(error);
    res
      .status(500)
      .json({ success: false, message: error.code || error.message });
  }
};

// get all user projects
export const getAllProjects = async (req: Request, res: Response) => {
  try {
    const { userId } = req.auth();
    if (!userId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const projects = await prisma.project.findMany({
      where: {
        userId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.status(200).json({ success: true, projects });
  } catch (error: any) {
    Sentry.captureException(error);
    res
      .status(500)
      .json({ success: false, message: error.code || error.message });
  }
};

// get project by id
export const getProjectById = async (req: Request, res: Response) => {
  try {
    const { userId } = req.auth();
    const { projectId } = req.params;

    if (!userId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const project = await prisma.project.findUnique({
      where: {
        id: String(projectId),
        userId,
      },
    });

    if (!project)
      return res
        .status(404)
        .json({ success: false, message: "Project not found" });

    res.status(200).json({ success: true, project });
  } catch (error: any) {
    Sentry.captureException(error);
    res
      .status(500)
      .json({ success: false, message: error.code || error.message });
  }
};

// publish / unpublish project
export const toggleProjectPublic = async (req: Request, res: Response) => {
  try {
    const { userId } = req.auth();
    const { projectId } = req.params;

    if (!userId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const project = await prisma.project.findUnique({
      where: {
        id: String(projectId),
        userId,
      },
    });

    if (!project)
      return res
        .status(404)
        .json({ success: false, message: "Project not found" });

    if (!project?.generatedImage && !project?.generatedVideo)
      return res
        .status(404)
        .json({ success: false, message: "Image or Video not generated" });

    await prisma.project.update({
      where: { id: String(projectId) },
      data: {
        isPublished: !project.isPublished,
      },
    });

    res.status(200).json({ success: true, isPublished: !project.isPublished });
  } catch (error: any) {
    Sentry.captureException(error);
    res
      .status(500)
      .json({ success: false, message: error.code || error.message });
  }
};

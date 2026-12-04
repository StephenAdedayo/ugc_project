import { Request, Response } from "express";
import * as Sentry from "@sentry/node";
import { prisma } from "../lib/prisma.js";
import { v2 as cloudinary } from "cloudinary";
import {
  GenerateContentConfig,
  HarmCategory,
  HarmBlockThreshold,
} from "@google/genai";
import fs from "fs";
import ai from "../lib/ai.js";
import axios from "axios";
import path from 'path'

const loadImage = (path: string, mimeType: string) => {
  return {
    inlineData: {
      data: fs.readFileSync(path).toString("base64"),
      mimeType,
    },
  };
};



export const createProject = async (req: Request, res: Response) => {
  let tempProjectId: string;
  const { userId } = req.auth();
  let isCreditDeducted = false;

  const {
    name = "New Project",
    aspectRatio,
    userPrompt,
    productName,
    productDescription,
    targetLength = 5,
  } = req.body;

  const images: any = req.files;

  if (images.length < 2 || !productName)
    return res
      .status(404)
      .json({ success: false, message: "Please upload at least 2 images" });

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || user.credits < 5)
    return res
      .status(404)
      .json({ success: false, message: "Insufficient credits" });
  else
    await prisma.user
      .update({
        where: { id: userId },
        data: {
          credits: {
            decrement: 5,
          },
        },
      })
      .then(() => (isCreditDeducted = true));
  try {
    let uploadedImages = await Promise.all(
      images.map(async (item: any) => {
        const result = await cloudinary.uploader.upload(item.path, {
          resource_type: "image",
        });
        return result.secure_url;
      }),
    );

    const project = await prisma.project.create({
      data: {
        name,
        userId,
        productName,
        productDescription,
        userPrompt,
        aspectRatio,
        targetLength: parseInt(targetLength),
        uploadedImages,
        isGenerating: true,
      },
    });

    tempProjectId = project.id;

    const model = "gemini-2.5-flash-image";

    const generationConfig: GenerateContentConfig = {
      maxOutputTokens: 32768,
      temperature: 1,
      topP: 0.95,
      responseModalities: ["IMAGE"],
      imageConfig: {
        aspectRatio: aspectRatio || "9:16",
        imageSize: "1K",
      },
      safetySettings: [
        {
          category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          threshold: HarmBlockThreshold.OFF,
        },

        {
          category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
          threshold: HarmBlockThreshold.OFF,
        },

        {
          category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          threshold: HarmBlockThreshold.OFF,
        },

        {
          category: HarmCategory.HARM_CATEGORY_HARASSMENT,
          threshold: HarmBlockThreshold.OFF,
        },
      ],
    };

    // images to base64 structure for ai model

    const img1base64 = loadImage(images[0].path, images[0].mimetype);
    const img2base64 = loadImage(images[1].path, images[1].mimetype);

    const prompt = {
      text: `Combine the person and product into a realistic photo. Make the person naturally hold or use the product. Match lighting, shadows, scale and perspective. Make the person stand in professional studio lighting. Output ecommerce-quality photo realistic imagery. ${userPrompt}`,
    };

    // generate image using ai model
    const response: any = await ai.models.generateContent({
      model,
      contents: [img1base64, img2base64, prompt],
      config: generationConfig,
    });

    // check if response is valid
    if (!response.candidates?.[0]?.content?.parts) {
      throw new Error("Unexpected response");
    }

    const parts = response?.candidates?.[0]?.content?.parts;

    let finalBuffer: Buffer | null = null;

    for (const part of parts) {
      if (part.inlineData) {
        finalBuffer = Buffer.from(part.inlineData.data, "base64");
      }
    }

    if (!finalBuffer) {
      throw new Error("Failed to generate image");
    }

    const base64Image = `data:image/png;base64,${finalBuffer.toString("base64")}`;

    const uploadResult = await cloudinary.uploader.upload(base64Image, {
      resource_type: "image",
    });

    await prisma.project.update({
      where: { id: project.id },
      data: {
        generatedImage: uploadResult.secure_url,
        isGenerating: false,
      },
    });

    res.status(201).json({ success: true, projectId: project.id });
  } catch (error: any) {
    // update project status and error message
    if (tempProjectId!) {
      await prisma.project.update({
        where: { id: tempProjectId },
        data: { isGenerating: false, error: error.message },
      });
    }

    if (isCreditDeducted) {
      // add credit back
      await prisma.user.update({
        where: { id: userId },
        data: {
          credits: {
            increment: 5,
          },
        },
      });
    }
    Sentry.captureException(error);
    console.log(error.message);
    
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createVideo = async (req: Request, res: Response) => {
  const { userId } = req.auth();
  const { projectId } = req.body;
  let isCreditDeducted = false;

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || user.credits < 10)
    return res
      .status(404)
      .json({ success: false, message: "Insufficient credits" });
  else
    await prisma.user
      .update({
        where: { id: userId },
        data: {
          credits: {
            decrement: 10,
          },
        },
      })
      .then(() => (isCreditDeducted = true));

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project || project.isGenerating) {
      return res
        .status(404)
        .json({ success: false, message: "Generation in progress" });
    }

    if (project.generatedVideo) {
      return res
        .status(404)
        .json({ success: false, message: "Video already generated" });
    }

    await prisma.project.update({
      where: { id: projectId },
      data: { isGenerating: true },
    });

    const prompt = `make the person showcase the product which is ${project.productName} ${project.productDescription && `and Product Description: ${project.productDescription}`}`;

    const model = "veo-3.1-generate-preview";
    // veo-3.1-generate-preview

    if(!project.generatedImage){
        throw new Error("Generated image not found")
    }

    const image = await axios.get(project.generatedImage, {responseType : "arraybuffer"})

    const imageBytes : any = Buffer.from(image.data)

    let operation:any = await ai.models.generateVideos({
        model,
        source: {
    prompt,
image : {
            imageBytes : imageBytes.toString("base64"),
            mimeType : 'image/png'
        },  },
        
        config : {
            aspectRatio : project?.aspectRatio || "9:16",
            numberOfVideos : 1,
            resolution : '720p'
        }
    })

    while(!operation.done){
        console.log("Waiting for video generation to complete...");
        await new Promise((resolve) => setTimeout(resolve, 10000))
        operation = await ai.operations.getVideosOperation({
            operation : operation
        })    
    }

    const filename = `${userId}-${Date.now()}.mp4`
    const filePath = path.join("videos", filename)

    // create images directory if it doesn't exist
    fs.mkdirSync('videos', {recursive : true})

    if(!operation.response.generatedVideos){
        throw new Error(operation.response.raiMediaFilteredReasons[0])
    }
    // download the video

    await ai.files.download({
        file : operation.response.generatedVideos[0].video,
        downloadPath : filePath
    })

    const uploadResult = await cloudinary.uploader.upload(filePath, {resource_type : 'video'})

    await prisma.project.update({
        where : {id : project.id},
        data : {
            generatedVideo : uploadResult.secure_url,
            isGenerating : false
        }
    })

    // remove video file from disk after upload
    fs.unlinkSync(filePath)

    res.status(200).json({success:true, message:'Video generation completed', videoUrl : uploadResult.secure_url})

  } catch (error: any) {
        // update project status and error message
      await prisma.project.update({
        where: { id: projectId, userId },
        data: { isGenerating: false, error: error.message },
      });

    if (isCreditDeducted) {
      // add credit back
      await prisma.user.update({
        where: { id: userId },
        data: {
          credits: {
            increment: 10,
          },
        },
      });
    }
    Sentry.captureException(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllPublishedProjects = async (req: Request, res: Response) => {
  try {

    const projects = await prisma.project.findMany({
        where : {isPublished : true}
    })

    res.status(200).json({success:true, projects})

  } catch (error: any) {
    Sentry.captureException(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteProject = async (req: Request, res: Response) => {
  try {

    const {userId} = req.auth()
    const {projectId} = req.params

    const project = await prisma.project.findUnique({
        where : {id:String(projectId), userId},

    })

    if(!project){
        return res.status(404).json({success:false, message:"Project not found"})
    }

    await prisma.project.delete({
        where:{
            id:String(projectId)
        }
    })

    res.status(200).json({success:true, message:'Project deleted'})

  } catch (error: any) {
    Sentry.captureException(error);
    res.status(500).json({ success: false, message: error.message });
  }
};









// for ai.models.generateContent
// you have to return an inlineData as such as above in the first function to get the path and mimetype



// for ai.interaction.create
// you just have to return an object has include type, data, mime_type








// // Keep your existing imports (Request, Response, fs, prisma, cloudinary, ai, Sentry).
// Remove GenerateContentConfig, HarmCategory and HarmBlockThreshold: they are no longer used.

// turn an uploaded file into an Interactions API image block
// using ai interactions
// const toImageBlock = (path: string, mimeType: string) => {
//   return {
//     type: "image" as const,
//     data: fs.readFileSync(path).toString("base64"),
//     mime_type: mimeType,
//   };
// };

// export const createProject = async (req: Request, res: Response) => {
//   let tempProjectId: string;
//   const { userId } = req.auth();
//   let isCreditDeducted = false;

//   const {
//     name = "New Project",
//     aspectRatio,
//     userPrompt,
//     productName,
//     productDescription,
//     targetLength = 5,
//   } = req.body;

//   const images: any = req.files;

//   if (images.length < 2 || !productName)
//     return res
//       .status(404)
//       .json({ success: false, message: "Please upload at least 2 images" });

//   const user = await prisma.user.findUnique({
//     where: { id: userId },
//   });

//   if (!user || user.credits < 5)
//     return res
//       .status(404)
//       .json({ success: false, message: "Insufficient credits" });
//   else
//     await prisma.user
//       .update({
//         where: { id: userId },
//         data: {
//           credits: {
//             decrement: 5,
//           },
//         },
//       })
//       .then(() => (isCreditDeducted = true));
//   try {
//     let uploadedImages = await Promise.all(
//       images.map(async (item: any) => {
//         const result = await cloudinary.uploader.upload(item.path, {
//           resource_type: "image",
//         });
//         return result.secure_url;
//       }),
//     );

//     const project = await prisma.project.create({
//       data: {
//         name,
//         userId,
//         productName,
//         productDescription,
//         userPrompt,
//         aspectRatio,
//         targetLength: parseInt(targetLength),
//         uploadedImages,
//         isGenerating: true,
//       },
//     });

//     tempProjectId = project.id;

//     const model = "gemini-3-pro-image-preview";

//     // images to base64 blocks for ai model
//     const img1 = toImageBlock(images[0].path, images[0].mimetype);
//     const img2 = toImageBlock(images[1].path, images[1].mimetype);

//     const prompt = {
//       type: "text" as const,
//       text: `Combine the person and product into a realistic photo. Make the person naturally hold or use the product. Match lighting, shadows, scale and perspective. Make the person stand in professional studio lighting. Output ecommerce-quality photo realistic imagery. ${userPrompt}`,
//     };

//     // generate image using the Interactions API
//     const interaction: any = await ai.interactions.create({
//       model,
//       input: [img1, img2, prompt],
//       response_format: {
//         type: "image",
//         aspect_ratio: aspectRatio || "9:16",
//       },
// generation_config: {
//         temperature: 1,
//         top_p: 0.95,
//         max_output_tokens: 32768,
//         image_config: {
//           aspect_ratio: aspectRatio || "9:16",
//           image_size: "1K",
//         },
//       },
//       store: false, // no need to keep this interaction on Google's servers
//     });

//     // check if response is valid
//     if (!interaction?.steps) {
//       throw new Error("Unexpected response");
//     }

//     // find the generated image inside the model_output steps
//     let finalBuffer: Buffer | null = null;

//     for (const step of interaction.steps) {
//       if (step.type !== "model_output") continue;

//       for (const block of step.content ?? []) {
//         if (block.type === "image" && block.data) {
//           finalBuffer = Buffer.from(block.data, "base64");
//         }
//       }
//     }

//     if (!finalBuffer) {
//       throw new Error("Failed to generate image");
//     }

//     const base64Image = `data:image/png;base64,${finalBuffer.toString("base64")}`;

//     const uploadResult = await cloudinary.uploader.upload(base64Image, {
//       resource_type: "image",
//     });

//     await prisma.project.update({
//       where: { id: project.id },
//       data: {
//         generatedImage: uploadResult.secure_url,
//         isGenerating: false,
//       },
//     });

//     res.status(201).json({ success: true, projectId: project.id });
//   } catch (error: any) {
//     // update project status and error message
//     if (tempProjectId!) {
//       await prisma.project.update({
//         where: { id: tempProjectId },
//         data: { isGenerating: false, error: error.message },
//       });
//     }

//     if (isCreditDeducted) {
//       // add credit back
//       await prisma.user.update({
//         where: { id: userId },
//         data: {
//           credits: {
//             increment: 5,
//           },
//         },
//       });
//     }
//     Sentry.captureException(error);
//     res.status(500).json({ success: false, message: error.message });
//   }
// };
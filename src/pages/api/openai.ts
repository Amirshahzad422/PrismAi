import { DEFAULT_OPENAI_MODEL } from "@/shared/Constants";
import { OpenAIModel } from "@/types/Model";
import * as dotenv from "dotenv";
import { NextApiRequest, NextApiResponse } from "next";
import { ChatCompletionRequestMessage, Configuration, OpenAIApi } from "openai";

dotenv.config();

const configuration = new Configuration({
  apiKey: process.env.OPENAI_API_KEY,
});

const openai = new OpenAIApi(configuration);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const body = req.body;
  const messages = (body?.messages || []) as ChatCompletionRequestMessage[];
  const model = (body?.model || DEFAULT_OPENAI_MODEL) as OpenAIModel;

  try {
    // Handle image generation models
    if (model.type === "image") {
      // Get the latest user message for image generation
      const latestMessage = messages[messages.length - 1];
      const prompt = latestMessage?.content || "";

      if (!prompt) {
        res.status(400).json({ error: "No prompt provided for image generation." });
        return;
      }

      const imageResponse = await openai.createImage({
        prompt: prompt,
        n: 1,
        size: "1024x1024",
        response_format: "url"
      });

      const imageUrl = imageResponse.data.data[0]?.url;
      
      if (!imageUrl) {
        res.status(400).json({ error: "Unable to generate image. Please try again." });
        return;
      }

      res.status(200).json({ 
        message: `Here's your generated image:`,
        imageUrl: imageUrl,
        type: "image"
      });
      return;
    }

    // Handle vision models (GPT-4o, etc.)
    if (model.type === "vision") {
      // Process messages to handle image data
      const processedMessages = messages.map((msg: any) => {
        if (msg.imageData && msg.role === "user") {
          // Convert base64 image data to OpenAI vision format
          return {
            role: msg.role,
            content: [
              {
                type: "text",
                text: msg.content || "Please analyze this image"
              },
              {
                type: "image_url",
                image_url: {
                  url: msg.imageData
                }
              }
            ]
          };
        }
        return {
          role: msg.role,
          content: msg.content
        };
      });

      // Handle chat completion with vision
      const promptMessage: ChatCompletionRequestMessage = {
        role: "system",
        content: "You are PrismAI with vision capabilities. You can analyze images and provide detailed descriptions, answer questions about visual content, and help with image-related tasks. Format your responses professionally using markdown with headings, bullet points, and **bold text** for clarity.",
      };

      const completion = await openai.createChatCompletion({
        model: model.id,
        temperature: 0.5,
        messages: [promptMessage, ...processedMessages],
      });

      const responseMessage = completion.data.choices[0].message?.content.trim();

      if (!responseMessage) {
        res.status(400).json({ error: "Unable to get response from OpenAI. Please try again." });
        return;
      }

      res.status(200).json({ message: responseMessage });
      return;
    }

    // Handle regular chat completion models
    const promptMessage: ChatCompletionRequestMessage = {
      role: "system",
      content: "You are PrismAI. You should format your responses professionally using markdown. Use headings (###, ####), bullet points (-), numbered lists (1., 2., 3.), and **bold text** to make responses clear and well-structured. Break down information into logical sections with clear headings to improve readability.",
    };

    const completion = await openai.createChatCompletion({
      model: model.id,
      temperature: 0.5,
      messages: [promptMessage, ...messages],
    });

    const responseMessage = completion.data.choices[0].message?.content.trim();

    if (!responseMessage) {
      res.status(400).json({ error: "Unable to get response from OpenAI. Please try again." });
      return;
    }

    res.status(200).json({ message: responseMessage });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "An error occurred during ping to OpenAI. Please try again.",
    });
  }
}

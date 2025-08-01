import "dotenv/config";
import express from "express";
import multer from "multer";
import fs from "fs/promises";
import { GoogleGenAI } from "@google/genai";

const app = express();
const upload = multer();
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const GEMINI_MODEL = "gemini-2.5-flash";

app.use(express.json());

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server ready on http://localhost:${PORT}`);
});

function extractGeneratedText(data) {
  try {
    const text =
      data?.response?.candidates?.[0]?.content?.parts?.[0]?.text ??
      data?.candidates?.[0]?.content?.parts?.[0]?.text ??
      data?.response?.candidates?.[0]?.content?.text;

    return text ?? JSON.stringify(data, null, 2);
  } catch (err) {
    console.error("Error extracting text:", err);
    return JSON.stringify(data, null, 2);
  }
}

app.post("/generate-text", async (req, res) => {
  try {
    const prompt = req.body?.prompt;
    if (!prompt) {
      res.status(400).json({ message: "No prompts have been filled yet!" });
      return;
    }
    const aiResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });

    res.json({ result: extractGeneratedText(aiResponse) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post(
  "/generate-text-from-image",
  upload.single("image"),
  async (req, res) => {
    try {
      const prompt = req.body?.prompt;
      if (!prompt) {
        res.status(400).json({ message: "No prompts have been filled yet!" });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ message: "The 'image' file must be uploaded!" });
        return;
      }

      const imgBase64 = file.buffer.toString("base64");
      const aiResponse = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          { text: prompt },
          { inlineData: { mimeType: file.mimetype, data: imgBase64 } },
        ],
      });

      res.json({ result: extractGeneratedText(aiResponse) });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

app.post(
  "/generate-from-document",
  upload.single("document"),
  async (req, res) => {
    try {
      const { prompt } = req.body;
      const docBase64 = req.file.buffer.toString("base64");
      const resp = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [
          { text: prompt || "Ringkas dokumen berikut:" },
          { inlineData: { mimeType: req.file.mimetype, data: docBase64 } },
        ],
      });
      res.json({ result: extractGeneratedText(resp) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

app.post("/generate-from-audio", upload.single("audio"), async (req, res) => {
  try {
    const { prompt } = req.body;
    const audioBase64 = req.file.buffer.toString("base64");
    const resp = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        { text: prompt || "Transkrip audio berikut:" },
        { inlineData: { mimeType: req.file.mimetype, data: audioBase64 } },
      ],
    });
    res.json({ result: extractGeneratedText(resp) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

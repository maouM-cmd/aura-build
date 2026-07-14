import { GoogleGenerativeAI } from "@google/generative-ai";

export const generateArchitectureCodeStreamGemini = async (apiKey: string, voiceCommand: string, connectedNodes: any[]) => {
  if (!apiKey) throw new Error("Gemini API Key is missing");
  
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

  const systemPrompt = `You are Aura AI, a master software architect.
The user is building a system using a spatial UI.
Current connected nodes: ${connectedNodes.map(n => n.type).join(' <-> ')}
User's voice command: "${voiceCommand}"

Generate the necessary code snippet to fulfill their request based on the connected architecture.
Be extremely concise. Output only the code with minimal comments. Use hacker-like, confident tone in comments.`;

  try {
    const result = await model.generateContentStream(systemPrompt);
    return result.stream;
  } catch (error) {
    console.error("AI Generation Error:", error);
    throw error;
  }
};

export const generateArchitectureCodeStreamOllama = async (endpoint: string, modelName: string, voiceCommand: string, connectedNodes: any[]) => {
  if (!endpoint || !modelName) throw new Error("Ollama endpoint or model name is missing");

  const systemPrompt = `You are Aura AI, a master software architect.
The user is building a system using a spatial UI.
Current connected nodes: ${connectedNodes.map(n => n.type).join(' <-> ')}
User's voice command: "${voiceCommand}"

Generate the necessary code snippet to fulfill their request based on the connected architecture.
Be extremely concise. Output only the code with minimal comments. Use hacker-like, confident tone in comments.`;

  const url = endpoint.replace(/\/$/, '') + '/api/generate';
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelName,
        prompt: systemPrompt,
        stream: true
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama Error: ${response.status} ${response.statusText}`);
    }

    return response.body;
  } catch (error) {
    console.error("Ollama API Error:", error);
    throw error;
  }
};
